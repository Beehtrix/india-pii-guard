# frozen_string_literal: true

# Purpose: Remembers which placeholder stands for which real value, and puts real values back on
#   unmask.

module IndiaPiiGuard
  # Remembers which placeholder stands for which real value.
  # It never leaves your process: only the masked text goes to the LLM.
  # Reuse one vault across a conversation so the same value keeps the same placeholder.
  class Vault
    TOKEN = /\[[A-Z]+_\d+\]/

    def initialize
      @token_by_key = {}
      @value_by_token = {}
      @counters = Hash.new(0)
    end

    def token_for(match)
      @token_by_key[[match.type, match.key]] ||= begin
        @counters[match.type] += 1
        token = "[#{match.type}_#{@counters[match.type]}]"
        @value_by_token[token] = match.value
        token
      end
    end

    # Put real values back. Unknown placeholders are left as they are.
    def restore(text)
      text.gsub(TOKEN) { |token| @value_by_token.fetch(token, token) }
    end

    def size
      @value_by_token.size
    end

    def to_h
      @value_by_token.dup
    end
  end
end
