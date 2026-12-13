# frozen_string_literal: true

# Purpose: Detector definitions (PAN, Aadhaar, GSTIN): the pattern for each identifier and the
#   checks that reject look-alikes.

module IndiaPiiGuard
  # One piece of PII found in the text. start/finish are character offsets.
  Match = Struct.new(:type, :value, :key, :start, :finish, keyword_init: true)

  # A detector = a regex that finds candidates + an optional validator that rejects false positives.
  # normalize turns different spellings of the same value into one key,
  # so "abcpe1234f" and "ABCPE1234F" get the same placeholder.
  #
  # If the pattern has a named group `value`, only that group is masked and the rest of the match
  # is context that stays visible, for example a keyword before a number:
  # /passport no\.? (?<value>[A-Z]\d{7})/ masks the number and keeps "passport no.".
  # A match whose value group is empty or did not take part is skipped.
  Detector = Struct.new(:type, :pattern, :validate, :normalize, keyword_init: true) do
    def scan(text)
      found = []
      grouped = pattern.names.include?("value")
      text.scan(pattern) do
        m = Regexp.last_match
        part = grouped ? :value : 0
        value = m[part]
        next if value.nil? || value.empty?
        next if validate && !validate.call(value)

        key = normalize ? normalize.call(value) : value
        found << Match.new(type: type, value: value, key: key, start: m.begin(part), finish: m.end(part))
      end
      found
    end
  end

  module Detectors
    # PAN: AAAPA9999A. The 4th letter is the holder type
    # (P person, C company, H HUF, F firm, A AOP, T trust, B BOI, L local authority, J juridical, G government).
    # Only letters next to it disqualify a match. Digits do not: a PAN inside a GSTIN
    # ("27ABCPE1234F1Z5") or glued to a phone number in a bad export must still be masked.
    PAN = Detector.new(
      type: "PAN",
      pattern: /(?<![A-Za-z])[A-Z]{3}[PCHFATBLJG][A-Z]\d{4}[A-Z](?![A-Za-z])/i,
      normalize: ->(v) { v.upcase }
    )

    # Aadhaar: 12 digits, first digit 2-9, last digit is a Verhoeff checksum.
    # Accepts "234567890123", "2345 6789 0123" and "2345-6789-0123".
    # Separators: one or two spaces of any kind that text copied from PDFs, Word and web pages
    # produces (normal, non-breaking U+00A0, thin U+2009, narrow no-break U+202F), or one hyphen
    # or dash (U+2010 to U+2013, which Word's autocorrect creates). Both gaps must use the same separator.
    AADHAAR_SEPARATOR = "((?:[ \u00A0\u2009\u202F]{1,2}|[-\u2010-\u2013])?)"
    AADHAAR = Detector.new(
      type: "AADHAAR",
      pattern: /(?<!\d)[2-9]\d{3}#{AADHAAR_SEPARATOR}\d{4}\1\d{4}(?!\d)/,
      validate: ->(v) { Verhoeff.valid?(v.delete("^0-9")) },
      normalize: ->(v) { v.delete("^0-9") }
    )

    # GSTIN: 2-digit state code + the holder's PAN + entity number + "Z" + check character,
    # for example 27ABCPE1234F1ZB. Masked as a whole when the check character is valid.
    # If it is not, the PAN detector still masks the PAN inside it.
    GSTIN = Detector.new(
      type: "GSTIN",
      pattern: /(?<![A-Za-z0-9])\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z](?![A-Za-z0-9])/i,
      validate: ->(v) { GstinCheck.valid?(v.upcase) },
      normalize: ->(v) { v.upcase }
    )

    # Indian mobile: 10 digits starting 6-9, written as 9876543210, 98765 43210 or 987 654 3210,
    # optionally after +91, 0091, "91 " / "91-" or a leading 0. There is no checksum, so any
    # such 10-digit number is masked; leave it out with except: [:phone] if that is too broad.
    # A bare "91" with no separator is not accepted, because "91" + 10 digits is also 12 digits
    # and could be an Aadhaar number.
    PHONE = Detector.new(
      type: "PHONE",
      pattern: /(?<![\d+])(?:(?:\+91|0091|91)[ -]?(?=[6-9])|0(?=[6-9]))?(?<!\d91)[6-9](?:\d{9}|\d{4}[ -]\d{5}|\d{2}[ -]\d{3}[ -]\d{4})(?!\d)/,
      normalize: ->(v) { v.delete("^0-9")[-10..] }
    )

    # Email: local part, @, a domain with at least one dot and a 2+ letter ending.
    EMAIL = Detector.new(
      type: "EMAIL",
      pattern: /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}(?![A-Za-z0-9-])/,
      normalize: ->(v) { v.downcase }
    )

    # IFSC: 4-letter bank code, a 0, then a 6-character branch code, for example HDFC0001234.
    # Not personal on its own, but next to an account number it points to one bank branch.
    IFSC = Detector.new(
      type: "IFSC",
      pattern: /(?<![A-Za-z0-9])[A-Z]{4}0[A-Z0-9]{6}(?![A-Za-z0-9])/i,
      normalize: ->(v) { v.upcase }
    )

    # Passport: one capital letter and 7 digits, for example A1234567 (all values here are synthetic).
    # The run must stand alone and the letter must be capital, because eight characters like this
    # also appear in product codes: "k1234567", "K12345678", "KL1234567", "K123456" and "K1234567A"
    # are all left alone. ePassports are reported to use two letters and six digits; that shape is
    # not masked yet.
    # Passport: a passport keyword, then one capital letter and 7 digits. The number alone is also
    # the shape of order, ticket and employee numbers ("Order A1234567"), so the keyword is what
    # makes it a passport. Passport numbers carry no checksum to confirm them.
    PASSPORT = Detector.new(
      type: "PASSPORT",
      pattern: /(?:passport|पासपोर्ट)(?: no\.?| number)?(?: is)?[:#]? ?(?<value>[A-Z]\d{7})(?![A-Za-z0-9])/i,
      normalize: ->(v) { v.upcase }
    )

    ALL = [AADHAAR, GSTIN, PAN, PASSPORT, PHONE, EMAIL, IFSC].freeze
    BY_NAME = ALL.to_h { |d| [d.type.downcase.to_sym, d] }.freeze

    # The names users pass to only: / except:, for example [:aadhaar, :gstin, :pan, :phone, :email, :ifsc].
    def self.names
      BY_NAME.keys
    end

    # Pick detectors by name. Names can be symbols or strings in any case (:pan, "PAN").
    # Every mistake raises, because a silently skipped detector means unmasked PII.
    def self.choose(only: nil, except: nil)
      raise ArgumentError, "pass only: or except:, not both" if only && except

      if only
        wanted = resolve(only)
        raise ArgumentError, "only: must name at least one detector (available: #{names.join(", ")})" if wanted.empty?

        ALL.select { |d| wanted.include?(d) }
      elsif except
        left = ALL - resolve(except)
        raise ArgumentError, "except: leaves no detector, so nothing would be masked" if left.empty?

        left
      else
        ALL
      end
    end

    def self.resolve(list)
      Array(list).map do |name|
        BY_NAME.fetch(name.to_s.strip.downcase.to_sym) do
          raise ArgumentError, "unknown detector #{name.inspect} (available: #{names.join(", ")})"
        end
      end
    end
    private_class_method :resolve
  end
end
