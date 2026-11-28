# frozen_string_literal: true

# Purpose: Tests the Verhoeff checksum, including rejection of non-digit input.

require "minitest/autorun"
require "india_pii_guard"

class VerhoeffTest < Minitest::Test
  V = IndiaPiiGuard::Verhoeff

  def test_known_example
    assert_equal 3, V.check_digit("236")
    assert V.valid?("2363")
    refute V.valid?("2364")
  end

  def test_valid_aadhaar
    assert V.valid?("234567890124")
  end

  def test_rejects_non_digit_input
    refute V.valid?("23456789x124"), "a letter must not count as 0"
    refute V.valid?("2345 6789 0124"), "separators must be stripped by the caller"
    refute V.valid?("")
    refute V.valid?("２３６３"), "full-width digits are not ASCII digits"
  end

  def test_check_digit_rejects_non_digit_input
    assert_raises(ArgumentError) { V.check_digit("23a") }
    assert_raises(ArgumentError) { V.check_digit("") }
  end
end
