# frozen_string_literal: true

# Purpose: GSTIN check character (15th character): calculation and validation.

module IndiaPiiGuard
  # The GSTIN check character (15th character): a Luhn-style checksum in base 36.
  module GstinCheck
    CHARS = [*"0".."9", *"A".."Z"].join.freeze
    FORMAT = /\A[0-9A-Z]{15}\z/

    module_function

    def valid?(gstin)
      return false unless gstin.is_a?(String) && FORMAT.match?(gstin)

      check_char(gstin[0, 14]) == gstin[14]
    end

    def check_char(first14)
      unless first14.is_a?(String) && /\A[0-9A-Z]{14}\z/.match?(first14)
        raise ArgumentError, "expected 14 characters 0-9 or A-Z, got #{first14.inspect}"
      end

      sum = first14.each_char.with_index.sum do |ch, i|
        product = CHARS.index(ch) * (i.even? ? 1 : 2)
        (product / 36) + (product % 36)
      end
      CHARS[(36 - (sum % 36)) % 36]
    end
  end
end
