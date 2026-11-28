# frozen_string_literal: true

# Purpose: Runs every shared case in fixtures/cases.json against the Ruby package.

require "json"
require "minitest/autorun"
require "india_pii_guard"

# Runs the shared cases in fixtures/cases.json. The TypeScript package runs the same file.
class ConformanceTest < Minitest::Test
  CASES = JSON.parse(File.read(File.expand_path("../../fixtures/cases.json", __dir__)))["cases"]

  CASES.each do |c|
    define_method("test_#{c["name"].gsub(/\W+/, "_")}") do
      options = (c["options"] || {}).transform_keys(&:to_sym)
      result = IndiaPiiGuard.mask(c["input"], **options)
      assert_equal c["masked"], result.text, "mask"
      assert_equal c.fetch("unmasked", c["input"]), IndiaPiiGuard.unmask(result.text, result.vault), "unmask"

      Array(c["replies"]).each do |r|
        assert_equal r["expected"], IndiaPiiGuard.unmask(r["reply"], result.vault), "reply"
      end
    end
  end
end
