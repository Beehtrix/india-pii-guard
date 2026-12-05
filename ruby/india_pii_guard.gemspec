# frozen_string_literal: true

# Purpose: Gem metadata published to RubyGems: name, version, files and Ruby version.

require_relative "lib/india_pii_guard/version"

Gem::Specification.new do |spec|
  spec.name = "india_pii_guard"
  spec.version = IndiaPiiGuard::VERSION
  spec.authors = ["Bhushan Naidu"]
  spec.summary = "Mask Indian PII (PAN, Aadhaar, ...) before text reaches an LLM, and restore it after."
  spec.homepage = "https://github.com/bhushan-naidu/india-pii-guard"
  spec.license = "MIT"
  spec.required_ruby_version = ">= 3.2"
  spec.metadata = {
    "source_code_uri" => spec.homepage,
    "changelog_uri" => "#{spec.homepage}/blob/main/CHANGELOG.md",
    "rubygems_mfa_required" => "true"
  }
  spec.files = Dir["lib/**/*.rb"] + ["README.md", "LICENSE"]
  spec.require_paths = ["lib"]
end
