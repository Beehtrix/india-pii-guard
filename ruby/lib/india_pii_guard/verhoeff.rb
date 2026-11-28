# frozen_string_literal: true

# Purpose: Verhoeff checksum, used to validate the last digit of an Aadhaar number.

module IndiaPiiGuard
  # Verhoeff checksum, used by Aadhaar for its last digit.
  # Checking it stops random 12-digit numbers (order IDs, amounts) from being masked.
  module Verhoeff
    D = [
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
      [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
      [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
      [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
      [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
      [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
      [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
      [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
      [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
    ].freeze

    P = [
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
      [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
      [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
      [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
      [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
      [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
      [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]
    ].freeze

    INV = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9].freeze

    # ASCII digits only. "x".to_i is 0 in Ruby, so without this a letter would count as a zero.
    DIGITS = /\A[0-9]+\z/

    module_function

    def valid?(digits)
      return false unless digits.is_a?(String) && DIGITS.match?(digits)

      c = 0
      digits.reverse.each_char.with_index { |ch, i| c = D[c][P[i % 8][ch.to_i]] }
      c.zero?
    end

    def check_digit(digits)
      raise ArgumentError, "expected ASCII digits only, got #{digits.inspect}" unless digits.is_a?(String) && DIGITS.match?(digits)

      c = 0
      digits.reverse.each_char.with_index { |ch, i| c = D[c][P[(i + 1) % 8][ch.to_i]] }
      INV[c]
    end
  end
end
