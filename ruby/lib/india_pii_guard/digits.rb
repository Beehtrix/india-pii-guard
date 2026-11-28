# frozen_string_literal: true

# Purpose: Reads the digits of nine Indian scripts as 0-9, so detectors find numbers written in
#   them.

module IndiaPiiGuard
  # Decimal digits of Indian scripts, read as 0-9 so detectors find numbers written in them.
  # Every script below has its digits 0-9 in one contiguous block starting at the code point listed.
  module Digits
    ZEROS = {
      devanagari: 0x0966, bengali: 0x09E6, gurmukhi: 0x0A66, gujarati: 0x0AE6, odia: 0x0B66,
      tamil: 0x0BE6, telugu: 0x0C66, kannada: 0x0CE6, malayalam: 0x0D66
    }.freeze

    FROM = ZEROS.values.map { |z| "#{z.chr(Encoding::UTF_8)}-#{(z + 9).chr(Encoding::UTF_8)}" }.join.freeze
    TO = ("0-9" * ZEROS.size).freeze

    # One character in, one character out, so match positions in the result
    # are valid positions in the original text.
    def self.to_ascii(text)
      text.tr(FROM, TO)
    end
  end
end
