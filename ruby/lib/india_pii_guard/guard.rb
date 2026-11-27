# frozen_string_literal: true

module IndiaPiiGuard
  Result = Struct.new(:text, :vault, :counts, keyword_init: true)

  class Guard
    def initialize(detectors: Detectors::ALL)
      @detectors = detectors
    end

    # Replace PII with placeholders like [PAN_1].
    # Pass the same vault for every message in a conversation.
    def mask(text, vault: Vault.new)
      matches = pick_non_overlapping(@detectors.flat_map { |d| d.scan(text) })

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
    def pick_non_overlapping(matches)
      matches
        .sort_by { |m| [m.start, -(m.finish - m.start)] }
        .each_with_object([]) do |m, kept|
          kept << m if kept.empty? || m.start >= kept.last.finish
        end
    end
  end
end
