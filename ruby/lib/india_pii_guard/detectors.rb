# frozen_string_literal: true

module IndiaPiiGuard
  # One piece of PII found in the text. start/finish are character offsets.
  Match = Struct.new(:type, :value, :key, :start, :finish, keyword_init: true)

  # A detector = a regex that finds candidates + an optional validator that rejects false positives.
  # normalize turns different spellings of the same value into one key,
  # so "abcpe1234f" and "ABCPE1234F" get the same placeholder.
  Detector = Struct.new(:type, :pattern, :validate, :normalize, keyword_init: true) do
    def scan(text)
      found = []
      text.scan(pattern) do
        m = Regexp.last_match
        value = m[0]
        next if validate && !validate.call(value)

        key = normalize ? normalize.call(value) : value
        found << Match.new(type: type, value: value, key: key, start: m.begin(0), finish: m.end(0))
      end
      found
    end
  end

  module Detectors
    # PAN: AAAPA9999A. The 4th letter is the holder type
    # (P person, C company, H HUF, F firm, A AOP, T trust, B BOI, L local authority, J juridical, G government).
    PAN = Detector.new(
      type: "PAN",
      pattern: /(?<![A-Za-z0-9])[A-Z]{3}[PCHFATBLJG][A-Z]\d{4}[A-Z](?![A-Za-z0-9])/i,
      normalize: ->(v) { v.upcase }
    )

    # Aadhaar: 12 digits, first digit 2-9, last digit is a Verhoeff checksum.
    # Accepts "234567890123", "2345 6789 0123" and "2345-6789-0123".
    AADHAAR = Detector.new(
      type: "AADHAAR",
      pattern: /(?<!\d)[2-9]\d{3}([ -]?)\d{4}\1\d{4}(?!\d)/,
      validate: ->(v) { Verhoeff.valid?(v.delete("^0-9")) },
      normalize: ->(v) { v.delete("^0-9") }
    )

    ALL = [AADHAAR, PAN].freeze
  end
end
