# frozen_string_literal: true

# Purpose: The masking pipeline: scan, validate, resolve overlaps, assign placeholders and build the
#   masked text.

module IndiaPiiGuard
  Result = Struct.new(:text, :vault, :counts, keyword_init: true)

  class Guard
    # only: / except: choose detectors by name, for example only: [:pan, :aadhaar].
    # detectors: takes Detector objects, for custom detectors.
    # With none of them, the IndiaPiiGuard.configure defaults apply (every detector, unless configured).
    def initialize(detectors: nil, only: nil, except: nil)
      raise ArgumentError, "pass detectors: or only:/except:, not both" if detectors && (only || except)

      @detectors =
        if detectors
          detectors
        elsif only || except
          Detectors.choose(only: only, except: except)
        else
          IndiaPiiGuard.configuration.detectors
        end
    end

    attr_reader :detectors

    # Replace PII with placeholders like [PAN_1].
    # Pass the same vault for every message in a conversation.
    def mask(text, vault: Vault.new)
      # Detectors read a copy with Indian-script digits as 0-9 (same length, same positions).
      # The original text is what gets replaced and what the vault stores.
      scan_text = Digits.to_ascii(text)
      matches = pick_non_overlapping(@detectors.flat_map { |d| d.scan(scan_text) })
      matches.each { |m| m.value = text[m.start...m.finish] }

      tokens = matches.map { |m| vault.token_for(m) } # assigned in reading order
      masked = text.dup
      matches.zip(tokens).reverse_each { |m, token| masked[m.start...m.finish] = token }

      Result.new(text: masked, vault: vault, counts: matches.map(&:type).tally)
    end

    def unmask(text, vault)
      vault.restore(text)
    end

    private

    # When two detectors claim overlapping text, the earlier and then longer match wins.
    # A full tie goes to the detector listed first, the same as in TypeScript, whose sort is stable.
    def pick_non_overlapping(matches)
      matches
        .each_with_index
        .sort_by { |m, i| [m.start, -(m.finish - m.start), i] }
        .map(&:first)
        .each_with_object([]) do |m, kept|
          kept << m if kept.empty? || m.start >= kept.last.finish
        end
    end
  end
end
