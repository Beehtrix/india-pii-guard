# frozen_string_literal: true

# Purpose: Ruby version of the Medium article example: mask a support ticket, send only placeholders
#   to any OpenAI-compatible LLM, and unmask the reply. Standard library only.
#
# Run it (Ruby 3.2+):
#   gem install india_pii_guard
#   ruby ticket.rb                      # no model: prints exactly what would be sent
#   LLM_BASE_URL=... LLM_API_KEY=... LLM_MODEL=... ruby ticket.rb   # with a real model
#
# Keep this file in step with the article: CI runs it on every pull request.

require "india_pii_guard"
require "net/http"
require "json"

ticket = <<~TEXT
  Hi, this is Priya. My EMI was debited twice this month.
  PAN ABCPE1234F, Aadhaar 2345 6789 0124, salary account IFSC HDFC0001234.
  Please refund the extra amount. Call me on 98765 43210 or mail priya.s@example.com.
TEXT

result = IndiaPiiGuard.mask(ticket)
puts "--- What the LLM receives ---", result.text
puts "Masked: #{result.counts}"

base, key, model = ENV.values_at("LLM_BASE_URL", "LLM_API_KEY", "LLM_MODEL")
unless base && model
  puts "\nSet LLM_BASE_URL, LLM_MODEL (and LLM_API_KEY) to call a model."
  exit
end

uri = URI("#{base}/chat/completions")
body = {
  model: model,
  messages: [
    { role: "system", content: "You are a support agent at an Indian lender. Write a short reply to the customer. Copy placeholders such as [PAN_1] exactly as written; never invent new ones." },
    { role: "user", content: result.text }
  ]
}
res = Net::HTTP.post(uri, body.to_json, "Content-Type" => "application/json", "Authorization" => "Bearer #{key}")
raise "LLM call failed: #{res.code} #{res.body}" unless res.is_a?(Net::HTTPSuccess)
reply = JSON.parse(res.body).dig("choices", 0, "message", "content")

puts "\n--- What the LLM replied ---", reply
puts "\n--- What your agent sees ---", IndiaPiiGuard.unmask(reply, result.vault)
