
import { useEffect, useRef, useState } from "react";
import { Turnstile } from "@marsidev/react-turnstile";
import "./aiDigitalTwin.css";

const SUGGESTIONS = [
  "Tell me about Ayush",
  "What did Ayush build at NYSCF?",
  "Explain ApplyPilot",
  "What are Ayush's strongest skills?",
];

const WELCOME = {
  role: "assistant",
  content:
    "Hello! I'm Ayush AI, your guide to Ayush Gehlot's engineering portfolio. Ask me about his projects, experience, or technical skills.",
};

export default function AIDigitalTwin() {
  // ==========================================
  // CHAT STATE
  // ==========================================

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // ==========================================
  // CLOUDFLARE TURNSTILE STATE
  // ==========================================

  const [turnstileToken, setTurnstileToken] = useState("");
  const [verificationError, setVerificationError] = useState(false);

  // ==========================================
  // REFS
  // ==========================================

  const bottomRef = useRef(null);
  const requestRef = useRef(null);
  const turnstileRef = useRef(null);
  const submittingRef = useRef(false);

  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

  // ==========================================
  // AUTO SCROLL
  // ==========================================

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }
  }, [messages, loading, open]);

  // ==========================================
  // CLEANUP
  // ==========================================

  useEffect(() => {
    return () => {
      requestRef.current?.abort();
    };
  }, []);

  // ==========================================
  // RESET TURNSTILE
  // ==========================================

  function resetVerification() {
    setTurnstileToken("");
    setVerificationError(false);
    turnstileRef.current?.reset();
  }

  // ==========================================
  // SEND MESSAGE TO GEMINI
  // ==========================================

  async function sendMessage(question = input) {
    const message = question.trim();

    if (
      !message ||
      submittingRef.current ||
      loading ||
      !turnstileToken ||
      message.length > 1000
    ) {
      return;
    }

    submittingRef.current = true;

    // Capture the verified token for this request.
    const token = turnstileToken;

    // Prevent reuse while the request is running.
    setTurnstileToken("");
    setInput("");

    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        content: message,
      },
    ]);

    setLoading(true);

    const controller = new AbortController();
    requestRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message,
          turnstileToken: token,
        }),
        signal: controller.signal,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            `AI request failed with status ${response.status}`
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            data.reply ||
            "I couldn't generate a response. Please try again.",
        },
      ]);
    } catch (error) {
      if (error.name !== "AbortError") {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              error.message ||
              "The AI assistant is temporarily unavailable.",
            error: true,
          },
        ]);
      }
    } finally {
      requestRef.current = null;
      submittingRef.current = false;
      setLoading(false);

      // Turnstile tokens are single-use.
      // Generate a fresh token for the next request.
      resetVerification();
    }
  }

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="ai-widget">
      {open && (
        <section
          className="ai-panel"
          aria-label="Ayush AI assistant"
        >
          {/* ==================================
              HEADER
          ================================== */}

          <header className="ai-header">
            <div className="ai-avatar">✦</div>

            <div className="ai-heading">
              <strong>AYUSH AI</strong>
              <span>Portfolio Intelligence</span>
            </div>

            <button
              type="button"
              className="ai-close"
              onClick={() => setOpen(false)}
              aria-label="Close AI assistant"
            >
              ×
            </button>
          </header>

          {/* ==================================
              CHAT MESSAGES
          ================================== */}

          <div
            className="ai-messages"
            role="log"
            aria-live="polite"
            aria-relevant="additions"
          >
            {messages.map((message, index) => (
              <div
                key={index}
                className={`ai-message ${message.role} ${
                  message.error ? "error" : ""
                }`}
              >
                {message.role === "assistant" && (
                  <span className="ai-message-label">
                    AYUSH AI
                  </span>
                )}

                <div className="ai-bubble">
                  {message.content}
                </div>
              </div>
            ))}

            {/* AI LOADING INDICATOR */}

            {loading && (
              <div className="ai-message assistant">
                <span className="ai-message-label">
                  AYUSH AI
                </span>

                <div className="ai-bubble ai-thinking">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* ==================================
              SUGGESTED QUESTIONS
          ================================== */}

          {messages.length === 1 && (
            <div className="ai-suggestions">
              {SUGGESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  disabled={loading || !turnstileToken}
                  onClick={() => sendMessage(question)}
                >
                  {question}
                </button>
              ))}
            </div>
          )}

          {/* ==================================
              CLOUDFLARE TURNSTILE
          ================================== */}

          <div className="ai-turnstile">
            {siteKey ? (
              <Turnstile
                ref={turnstileRef}
                siteKey={siteKey}
                options={{
                  action: "portfolio-chat",
                  theme: "dark",
                }}
                onSuccess={(token) => {
                  setTurnstileToken(token);
                  setVerificationError(false);
                }}
                onExpire={() => {
                  setTurnstileToken("");
                }}
                onError={() => {
                  setTurnstileToken("");
                  setVerificationError(true);
                }}
              />
            ) : (
              <span className="ai-verification-error">
                AI verification is not configured.
              </span>
            )}
          </div>

          {verificationError && (
            <div
              className="ai-verification-error"
              role="alert"
            >
              Security verification failed.
              <button
                type="button"
                onClick={resetVerification}
              >
                Retry verification
              </button>
            </div>
          )}

          {/* ==================================
              CHAT INPUT
          ================================== */}

          <form
            className="ai-input-form"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage();
            }}
          >
            <input
              value={input}
              onChange={(event) =>
                setInput(event.target.value)
              }
              placeholder={
                loading
                  ? "Ayush AI is thinking..."
                  : !turnstileToken
                    ? "Waiting for security verification..."
                    : "Ask about Ayush..."
              }
              maxLength={1000}
              disabled={loading}
              aria-label="Ask Ayush AI a question"
            />

            <button
              type="submit"
              disabled={
                loading ||
                !input.trim() ||
                !turnstileToken
              }
              aria-label="Send message"
            >
              ➤
            </button>
          </form>

          {/* ==================================
              FOOTER
          ================================== */}

          <div className="ai-footer">
            AI-generated answers · Verify important details
          </div>
        </section>
      )}

      {/* ======================================
          FLOATING AI ORB
      ====================================== */}

      <button
        type="button"
        className={`ai-launcher ${
          open ? "active" : ""
        }`}
        onClick={() => setOpen((value) => !value)}
        aria-label={
          open ? "Close Ayush AI" : "Open Ayush AI"
        }
        aria-expanded={open}
      >
        <span className="ai-launcher-core">
          {open ? "×" : "✦"}
        </span>
      </button>
    </div>
  );
}
