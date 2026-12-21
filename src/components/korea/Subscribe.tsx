import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { useReplayWhenHydrated } from "@/lib/prehydration";
import { isValidEmail, submitSubscribe, type SubscribePlacement } from "@/lib/subscribe";

/* ---------- Copy (Dima, 15.12.2026; no word about how often letters come) */

const COPY = {
  title: "Підпишіться на розсилку PointCamp",
  text: "Першими дізнавайтеся, коли відкриваємо набір, і читайте корисне про дитячі поїздки. Відписатися можна будь-коли.",
  label: "E-mail",
  placeholder: "ваш e-mail",
  submit: "Підписатися",
  submitting: "Надсилаємо…",
  success: "Дякуємо! Ви в розсилці PointCamp.",
  emailEmpty: "Вкажіть e-mail.",
  emailInvalid: "Перевірте e-mail, наприклад olena@gmail.com.",
  sendError: "Не вдалося підписатися. Спробуйте ще раз.",
};

type Status = "idle" | "submitting" | "success" | "error";

/**
 * Newsletter form: e-mail + button, in two places: `price` (a card after the price block,
 * light paper) and `footer` (on ink). Honeypot `website`; states idle → submitting →
 * success | error (the form stays, the message says what to do). Sending: submitSubscribe()
 * in src/lib/subscribe.ts. A submit before hydration is held by the inline guard and
 * replayed (src/lib/prehydration.ts).
 *
 * No <input> is on the page until the visitor taps the block: a button that looks like the
 * field stands in its place. The Instagram in-app browser autofills every field of the page
 * and, while a lead was being filled, scrolled down to this one, readOnly or not (Dima's
 * iPhone, 21.12.2026). The first tap mounts the real field and focuses it inside the same tap
 * (the iOS keyboard needs that); going anywhere else removes it and keeps the typed text.
 * Never render a field here by default.
 */
export function Subscribe({ placement }: { placement: SubscribePlacement }) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string>();
  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLParagraphElement>(null);
  const sendingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const openFieldRef = useRef<HTMLButtonElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  useReplayWhenHydrated(openFieldRef);
  useReplayWhenHydrated(submitRef);

  const dark = placement === "footer";
  // Footer column headings are <p> (as the other footer columns); after the price, a card h3.
  const Heading = dark ? "p" : "h3";
  const id = `subscribe-${placement}`;

  useEffect(() => {
    if (!open || status === "submitting" || status === "success") return;
    const onOutside = (event: Event) => {
      if (event.target instanceof Node && !formRef.current?.contains(event.target)) {
        setDraft(inputRef.current?.value ?? "");
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("focusin", onOutside, true);
    return () => {
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("focusin", onOutside, true);
    };
  }, [open, status]);

  /** Synchronous on purpose: iOS opens the keyboard only for a focus() inside the tap. */
  function openField(event: MouseEvent) {
    // The submit button turns into type="submit" during this very click: do not submit yet.
    event.preventDefault();
    flushSync(() => setOpen(true));
    inputRef.current?.focus();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendingRef.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();

    const message = !email ? COPY.emailEmpty : isValidEmail(email) ? undefined : COPY.emailInvalid;
    setError(message);
    if (message) {
      inputRef.current?.focus();
      return;
    }
    // Honeypot filled: a bot. Pretend success, send nothing.
    if (String(data.get("website") ?? "").trim()) {
      setStatus("success");
      return;
    }

    sendingRef.current = true;
    setStatus("submitting");
    const result = await submitSubscribe(email, placement);
    sendingRef.current = false;
    if (result.ok) {
      setStatus("success");
      requestAnimationFrame(() => successRef.current?.focus());
    } else {
      setStatus("error");
      setError(COPY.sendError);
    }
  }

  const titleClass = dark
    ? "m-0 text-[13px] font-black tracking-[0.08em] text-[#bdb6a6] uppercase"
    : "m-0 text-[22px] leading-[1.2] font-black";
  const textClass = dark
    ? "m-0 text-[15px] leading-[1.55] text-[#d7d1c3]"
    : "m-0 text-[15px] leading-[1.55] text-ink-soft";

  return (
    <div
      className={
        dark
          ? "flex flex-col gap-3 border-t border-[#3a3833] pt-6 lg:flex-row lg:items-start lg:justify-between lg:gap-10"
          : "pk-card flex flex-col gap-4 px-6 py-7 lg:flex-row lg:items-center lg:justify-between lg:gap-10"
      }
    >
      <div className="flex max-w-[560px] flex-col gap-2">
        <Heading id={`${id}-title`} className={titleClass}>
          {COPY.title}
        </Heading>
        <p className={textClass}>{COPY.text}</p>
      </div>

      {status === "success" ? (
        <p
          ref={successRef}
          tabIndex={-1}
          role="status"
          className={`m-0 text-[17px] leading-[1.45] font-black lg:min-w-[420px] ${dark ? "text-lime" : "text-ink"}`}
        >
          {COPY.success}
        </p>
      ) : (
        <form
          ref={formRef}
          data-ready=""
          method="post"
          noValidate
          onSubmit={onSubmit}
          aria-labelledby={`${id}-title`}
          className="flex w-full flex-col gap-2 lg:w-auto lg:min-w-[480px]"
        >
          <div className={`pk-field${error ? " pk-field--error" : ""}`}>
            {open && (
              <label htmlFor={`${id}-field`} className="sr-only">
                {COPY.label}
              </label>
            )}
            <div className="flex flex-col gap-3 md:flex-row">
              {open ? (
                <input
                  ref={inputRef}
                  id={`${id}-field`}
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  defaultValue={draft}
                  placeholder={COPY.placeholder}
                  aria-invalid={error ? true : false}
                  aria-describedby={error ? `${id}-msg` : undefined}
                  className="box-border w-full md:flex-1"
                  onInput={() => {
                    if (error) setError(undefined);
                    if (status === "error") setStatus("idle");
                  }}
                />
              ) : (
                <button
                  ref={openFieldRef}
                  data-replay
                  type="button"
                  aria-label={draft ? `${COPY.label}: ${draft}` : COPY.label}
                  className={`sb-open box-border w-full md:flex-1 ${draft ? "" : "is-empty"}`}
                  onClick={openField}
                >
                  {draft || COPY.placeholder}
                </button>
              )}
              <button
                ref={submitRef}
                data-replay
                type={open ? "submit" : "button"}
                onClick={open ? undefined : openField}
                className={`pk-btn box-border min-h-[52px] px-6 whitespace-nowrap ${dark ? "" : "pk-btn--ink"}`}
                disabled={status === "submitting"}
              >
                {status === "submitting" ? COPY.submitting : COPY.submit}
              </button>
            </div>
            {error && (
              <span
                id={`${id}-msg`}
                role="alert"
                className={`pk-field__msg${dark ? " !text-[#ff9b8a]" : ""}`}
              >
                {error}
              </span>
            )}
          </div>
          {/* Honeypot: hidden from people and assistive tech; bots fill it. */}
          {open && (
            <div aria-hidden="true" className="absolute -left-[10000px] size-px overflow-hidden">
              <input id={`${id}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
            </div>
          )}
        </form>
      )}
    </div>
  );
}
