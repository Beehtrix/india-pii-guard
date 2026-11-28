# frozen_string_literal: true

# Purpose: Tests the Indian-script digit conversion.

require "minitest/autorun"
require "india_pii_guard"

class DigitsTest < Minitest::Test
  def test_every_script_maps_zero_to_nine
    IndiaPiiGuard::Digits::ZEROS.each do |script, zero|
      native = (0..9).map { |n| (zero + n).chr(Encoding::UTF_8) }.join
      assert_equal "0123456789", IndiaPiiGuard::Digits.to_ascii(native), script.to_s
    end
  end

  def test_keeps_length_and_other_text
    text = "आधार २३४५, PAN ABC"
    out = IndiaPiiGuard::Digits.to_ascii(text)
    assert_equal "आधार 2345, PAN ABC", out
    assert_equal text.length, out.length
  end
end
