# frozen_string_literal: true

# Purpose: Tests choosing detectors by name: only, except, configure, and the errors for mistakes.

require "minitest/autorun"
require "india_pii_guard"

class DetectorChoiceTest < Minitest::Test
  def teardown
    IndiaPiiGuard.reset_configuration!
  end

  def test_names
    assert_equal %i[aadhaar gstin pan passport phone email ifsc], IndiaPiiGuard::Detectors.names
  end

  def test_symbols_and_strings_in_any_case
    assert_equal [IndiaPiiGuard::Detectors::PAN], IndiaPiiGuard::Detectors.choose(only: ["PAN"])
    assert_equal [IndiaPiiGuard::Detectors::PAN], IndiaPiiGuard::Detectors.choose(only: [:pan])
  end

  def test_unknown_name_raises_with_the_valid_names
    error = assert_raises(ArgumentError) { IndiaPiiGuard.mask("x", only: [:pann]) }
    assert_includes error.message, ":pann"
    assert_includes error.message, "aadhaar, gstin, pan, passport, phone, email, ifsc"
  end

  def test_invalid_choices_raise
    assert_raises(ArgumentError) { IndiaPiiGuard.mask("x", only: [:pan], except: [:gstin]) }
    assert_raises(ArgumentError) { IndiaPiiGuard.mask("x", only: []) }
    assert_raises(ArgumentError) { IndiaPiiGuard.mask("x", except: IndiaPiiGuard::Detectors.names) }
    assert_raises(ArgumentError) do
      IndiaPiiGuard::Guard.new(detectors: [IndiaPiiGuard::Detectors::PAN], only: [:pan])
    end
  end

  def test_configure_sets_the_app_wide_default
    IndiaPiiGuard.configure { |c| c.except = [:gstin] }
    assert_equal "GSTIN 27[PAN_1]1ZB", IndiaPiiGuard.mask("GSTIN 27ABCPE1234F1ZB").text
  end

  def test_per_call_choice_replaces_the_default
    IndiaPiiGuard.configure { |c| c.except = [:gstin] }
    assert_equal "GSTIN [GSTIN_1]", IndiaPiiGuard.mask("GSTIN 27ABCPE1234F1ZB", only: [:gstin]).text
  end

  def test_configure_rejects_a_typo_immediately
    assert_raises(ArgumentError) { IndiaPiiGuard.configure { |c| c.only = [:aadhar] } }
  end

  def test_guard_keeps_its_choice
    guard = IndiaPiiGuard::Guard.new(only: [:aadhaar])
    assert_equal "PAN ABCPE1234F [AADHAAR_1]", guard.mask("PAN ABCPE1234F 234567890124").text
  end
end
