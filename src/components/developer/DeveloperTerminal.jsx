
import { useEffect, useRef, useState } from "react";
import { Turnstile } from "@marsidev/react-turnstile";
import "./developer.css";

const SKILLS = [
  "C, C++, Python, Java, JavaScript",
  "React, Three.js, Node.js, Express, Flask",
  "AWS, Docker, MongoDB, PostgreSQL",
  "Embedded systems, Raspberry Pi, PID control",
];

export default function DeveloperTerminal({
  projects,
  onSelectProject,
  onNavigate,
}) {
  // ==========================================
  // TERMINAL STATE
  // ==========================================

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");

  const [output, setOutput] = useState([
    {
      type: "system",
      text: "SPACEFOLIO TERMINAL v2.0\nAI-powered Developer Mode\nType help to begin.",
    },
  ]);

  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // ==========================================
  // AI AND SECURITY STATE
  // ==========================================

  const [aiLoading, setAiLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [verificationError, setVerificationError] =
    useState(false);

  // ==========================================
  // REFS
  // ==========================================

  const inputRef = useRef(null);
  const outputRef = useRef(null);
  const turnstileRef = useRef(null);
  const requestRef = useRef(null);
  const submittingRef = useRef(false);

  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

  // ==========================================
  // KEYBOARD SHORTCUTS
  // ==========================================

  useEffect(() => {
    function handleShortcut(event) {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setOpen((current) => !current);
      }

      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    window.addEventListener("keydown", handleShortcut);

    return () =>
      window.removeEventListener("keydown", handleShortcut);
  }, []);

  // ==========================================
  // AUTO FOCUS
  // ==========================================

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  // ==========================================
  // AUTO SCROLL
  // ==========================================

  useEffect(() => {
    if (open) {
      outputRef.current?.scrollTo({
        top: outputRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [output, open, aiLoading]);

  // ==========================================
  // CLEANUP
  // ==========================================

  useEffect(() => {
    return () => {
      requestRef.current?.abort();
    };
  }, []);

  // ==========================================
  // RESET SECURITY VERIFICATION
  // ==========================================

  function resetVerification() {
    setTurnstileToken("");
    setVerificationError(false);
    turnstileRef.current?.reset();
  }

  function closeTerminal() {
    setTurnstileToken("");
    setVerificationError(false);
    setOpen(false);
  }

  // ==========================================
  // SECURE AI REQUEST
  // ==========================================

  async function askAI(question) {
    if (submittingRef.current) {
      setOutput((prev) => [
        ...prev,
        {
          type: "error",
          text: "An AI request is already running.",
        },
      ]);

      return;
    }

    if (!turnstileToken) {
      setOutput((prev) => [
        ...prev,
        {
          type: "error",
          text: "Security verification is pending. Please wait and retry.",
        },
      ]);

      return;
    }

    if (question.length > 1000) {
      setOutput((prev) => [
        ...prev,
        {
          type: "error",
          text: "Question must not exceed 1000 characters.",
        },
      ]);

      return;
    }

    submittingRef.current = true;

    const token = turnstileToken;

    // Prevent token reuse.
    setTurnstileToken("");
    setAiLoading(true);

    const controller = new AbortController();
    requestRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          message: question,
          turnstileToken: token,
        }),

        signal: controller.signal,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "AI request failed."
        );
      }

      setOutput((prev) => [
        ...prev,
        {
          type: "ai",
          text: `AYUSH AI:\n\n${
            data.reply || "No response generated."
          }`,
        },
      ]);
    } catch (error) {
      if (error.name !== "AbortError") {
        setOutput((prev) => [
          ...prev,
          {
            type: "error",
            text: `AI Error: ${
              error.message ||
              "AI service temporarily unavailable."
            }`,
          },
        ]);
      }
    } finally {
      requestRef.current = null;
      submittingRef.current = false;
      setAiLoading(false);

      // Obtain a new token for the next request.
      resetVerification();
    }
  }

  // ==========================================
  // COMMAND EXECUTION
  // ==========================================

  function executeCommand() {
    const raw = input.trim();

    if (!raw) return;

    const command = raw.toLowerCase();
    const [action, ...args] = command.split(/\s+/);

    setHistory((previous) => [...previous, raw]);
    setHistoryIndex(-1);
    setInput("");

    if (command === "clear") {
      setOutput([]);
      return;
    }

    let result = "";

    switch (action) {
      // ======================================
      // HELP
      // ======================================

      case "help":
        result = [
          "AVAILABLE COMMANDS",
          "",
          "help           Show commands",
          "whoami         About Ayush",
          "projects       List projects",
          "skills         Technical skills",
          "experience     Professional experience",
          "open <id>      Open a project",
          "ask <question> Ask Ayush AI",
          "status         AI security status",
          "resume         View resume",
          "contact        Navigate to contact",
          "clear          Clear terminal",
          "exit           Close terminal",
          "",
          "AI COMMAND EXAMPLES",
          "",
          "ask Tell me about Ayush",
          "ask Explain ApplyPilot",
          "ask What did Ayush build at NYSCF?",
        ].join("\n");

        break;

      // ======================================
      // WHOAMI
      // ======================================

      case "whoami":
        result =
          "Ayush Gehlot\n" +
          "Software Engineer\n" +
          "M.S. Computer Science — Pace University, May 2026\n" +
          "Full-stack | AI | Cloud | Embedded Systems";

        break;

      // ======================================
      // PROJECTS
      // ======================================

      case "projects":
        result = projects
          .map(
            (project) =>
              `${project.id} — ${project.title}`
          )
          .join("\n");

        break;

      // ======================================
      // SKILLS
      // ======================================

      case "skills":
        result = SKILLS.join("\n");

        break;

      // ======================================
      // EXPERIENCE
      // ======================================

      case "experience":
        result =
          "NYSCF — Automation / Software Engineering Intern\n" +
          "Dream Team Technologies — Full-Stack Intern\n" +
          "DRDO — Hardware Engineering";

        break;

      // ======================================
      // OPEN PROJECT
      // ======================================

      case "open": {
        const id = args.join(" ");

        const project = projects.find(
          (item) =>
            item.id.toLowerCase() === id ||
            item.title.toLowerCase() === id
        );

        if (project) {
          onSelectProject(project);

          result = `Opening ${project.title}...`;

          closeTerminal();
        } else {
          result =
            `Project not found: ${id}\n` +
            "Type projects to list available IDs.";
        }

        break;
      }

      // ======================================
      // CONTACT
      // ======================================

      case "contact":
        onNavigate("contact");
        closeTerminal();

        result = "Navigating to contact...";

        break;

      // ======================================
      // RESUME
      // ======================================

      case "resume":
        window.open(
          "/Ayush.pdf",
          "_blank",
          "noopener,noreferrer"
        );

        result = "Opening resume...";

        break;

      // ======================================
      // SECURITY STATUS
      // ======================================

      case "status":
        result = [
          "SPACEFOLIO AI STATUS",
          "",
          `Turnstile: ${
            verificationError
              ? "VERIFICATION FAILED"
              : turnstileToken
                ? "TOKEN READY"
                : "PENDING"
          }`,
          `AI Request: ${
            aiLoading ? "PROCESSING" : "IDLE"
          }`,
          "AI Provider: Google Gemini",
          "Rate Limiter: Upstash Redis (server-side)",
          "API Endpoint: /api/chat",
        ].join("\n");

        break;

      // ======================================
      // ASK AI
      // ======================================

      case "ask": {
        const question = raw.slice(3).trim();

        if (!question) {
          result = "Usage: ask <your question>";
          break;
        }

        if (question.length > 1000) {
          result =
            "Question must not exceed 1000 characters.";

          break;
        }

        if (submittingRef.current) {
          result =
            "An AI request is already running. Please wait.";

          break;
        }

        if (!turnstileToken) {
          result =
            "Security verification is pending.\n" +
            "Wait for verification and try again.";

          break;
        }

        setOutput((previous) => [
          ...previous,
          {
            type: "command",
            text: `$ ${raw}`,
          },
          {
            type: "system",
            text: "Connecting securely to Ayush AI...",
          },
        ]);

        void askAI(question);

        return;
      }

      // ======================================
      // EXIT
      // ======================================

      case "exit":
        closeTerminal();

        result = "Terminal closed.";

        break;

      // ======================================
      // UNKNOWN COMMAND
      // ======================================

      default:
        result =
          `Unknown command: ${raw}\n` +
          "Type help for available commands.";
    }

    setOutput((previous) => [
      ...previous,
      {
        type: "command",
        text: `$ ${raw}`,
      },
      {
        type: "result",
        text: result,
      },
    ]);
  }

  // ==========================================
  // COMMAND HISTORY
  // ==========================================

  function handleKeyDown(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      executeCommand();
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();

      if (!history.length) return;

      const next =
        historyIndex === -1
          ? history.length - 1
          : Math.max(0, historyIndex - 1);

      setHistoryIndex(next);
      setInput(history[next]);
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();

      if (historyIndex === -1) return;

      const next = historyIndex + 1;

      if (next >= history.length) {
        setHistoryIndex(-1);
        setInput("");
      } else {
        setHistoryIndex(next);
        setInput(history[next]);
      }
    }
  }

  // ==========================================
  // TERMINAL UI
  // ==========================================

  return (
    <>
      <button
        type="button"
        className="dev-launcher"
        onClick={() => {
          setTurnstileToken("");
          setOpen(true);
        }}
        aria-label="Open Developer Mode"
        title="Developer Mode (⌘ K / Ctrl K)"
      >
        <span aria-hidden="true">&gt;_</span>
      </button>

      {open && (
        <div
          className="dev-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeTerminal();
            }
          }}
        >
          <section
            className="dev-terminal"
            role="dialog"
            aria-modal="true"
            aria-label="Spacefolio Developer Terminal"
          >
            {/* TERMINAL HEADER */}

            <header className="dev-header">
              <div
                className="dev-dots"
                aria-hidden="true"
              >
                <span />
                <span />
                <span />
              </div>

              <span>ayush@spacefolio:~</span>

              <button
                type="button"
                onClick={closeTerminal}
                aria-label="Close terminal"
              >
                ×
              </button>
            </header>

            {/* TERMINAL OUTPUT */}

            <div
              className="dev-output"
              ref={outputRef}
              role="log"
              aria-live="polite"
            >
              {output.map((entry, index) => (
                <pre
                  key={index}
                  className={`dev-line dev-${entry.type}`}
                >
                  {entry.text}
                </pre>
              ))}

              {aiLoading && (
                <pre className="dev-line dev-system dev-ai-loading">
                  Processing AI request...
                </pre>
              )}
            </div>

            {/* SECURITY STATUS */}

            <div className="dev-security-status">
              <span
                className={`dev-security-dot ${
                  turnstileToken
                    ? "verified"
                    : verificationError
                      ? "failed"
                      : "pending"
                }`}
              />

              <span>
                {verificationError
                  ? "Security verification failed"
                  : turnstileToken
                    ? "AI security token ready"
                    : "Waiting for security verification"}
              </span>

              <span className="dev-ai-provider">
                GEMINI AI
              </span>
            </div>

            {/* CLOUDFLARE TURNSTILE */}

            <div className="dev-turnstile">
              {siteKey ? (
                <Turnstile
                  ref={turnstileRef}
                  siteKey={siteKey}
                  options={{
                    action: "portfolio-chat",
                    theme: "dark",
                    size: "compact",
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
                <span className="dev-error">
                  AI verification is not configured.
                </span>
              )}

              {verificationError && (
                <button
                  type="button"
                  className="dev-retry-verification"
                  onClick={resetVerification}
                >
                  Retry verification
                </button>
              )}
            </div>

            {/* COMMAND INPUT */}

            <div className="dev-input-row">
              <span>$</span>

              <input
                ref={inputRef}
                value={input}
                onChange={(event) =>
                  setInput(event.target.value)
                }
                onKeyDown={handleKeyDown}
                placeholder="Type a command..."
                aria-label="Terminal command"
                autoComplete="off"
                spellCheck={false}
                maxLength={1004}
              />

              <button
                type="button"
                onClick={executeCommand}
              >
                Run
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
