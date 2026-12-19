import { useEffect, useRef, useState } from "react";
import { GuideEnquiry, ShareQuestion } from "./GuideActions.jsx";
import { ArrowUp, ArrowUpRight, ChevronRight, Medal, MessageCircle, PenLine, RefreshCw, Trophy, Users } from "lucide-react";
import { Link } from "@/compat/navigation";
import { createWhatsAppUrl } from "../../config/business.js";
import { CATALOG_CHANGED_EVENT, catalogApi, categoryApi } from "../../services/apiClient.js";
import { createGuide } from "../../lib/assistant/conversation.js";
import { productEnquiryHref, productLabel } from "../../utils/productEnquiry.js";

const starters = [
  [Trophy, "Cricket tournament trophies"],
  [Medal, "School annual day medals"],
  [Users, "Best employee awards"],
  [PenLine, "Can you engrave our logo?"],
];

function useGuide(active) {
  const [guide, setGuide] = useState(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!active) return;
    let request = 0;
    async function load() {
      const latest = ++request;
      try {
        const [products, categories] = await Promise.all([catalogApi.list(), categoryApi.list()]);
        if (latest === request) setGuide(createGuide(products, categories));
      } catch {
        if (latest === request) setGuide(createGuide());
      }
    }
    load();
    window.addEventListener(CATALOG_CHANGED_EVENT, load);
    return () => {
      request++;
      window.removeEventListener(CATALOG_CHANGED_EVENT, load);
    };
  }, [active, retry]);
  return [guide, () => { setGuide(null); setRetry(n => n + 1); }];
}

function Result({ product, quantity, onNavigate }) {
  return <div className="aa-chat-result">
    <Link to={`/products/${encodeURIComponent(product.id)}`} prefetch={false} onClick={onNavigate} aria-label={`View ${productLabel(product)}`}>
      {product.image && <img src={product.image} width={46} height={56} alt="" loading="lazy" />}
      <span>{product.name}<small>{product.modelCode}</small></span>
    </Link>
    <Link to={productEnquiryHref(product, quantity)} prefetch={false} onClick={onNavigate} aria-label={`Enquire about ${productLabel(product)}`}>Enquire <ArrowUpRight size={13} /></Link>
  </div>;
}

function ReplyLink({ link: [url, label], onNavigate }) {
  const content = <>{label} <ArrowUpRight size={13} /></>;
  return url.startsWith("https://")
    ? <a className="aa-chat-link" href={url} target="_blank" rel="noreferrer">{content}</a>
    : <Link className="aa-chat-link" to={url} onClick={onNavigate} prefetch={false}>{content}</Link>;
}

export default function AwardGuide({ settings, pathname, active, onNavigate, turns, setTurns }) {
  const [guide, retry] = useGuide(active);
  const [quote, setQuote] = useState(null);
  const [draft, setDraft] = useState("");
  const log = useRef(null);
  const input = useRef(null);
  const latest = turns.at(-1);
  const currentId = pathname.match(/^\/products\/([^/]+)\/?$/)?.[1];
  const current = guide?.byId.get(currentId);
  const selected = latest?.context.ids?.length === 1 ? guide?.byId.get(latest.context.ids[0]) : !latest?.context.ids && current;
  const qty = latest?.context.quantity;
  const handoff = createWhatsAppUrl(
    `Hi Award Arts, I’d like a quote for ${selected ? productLabel(selected) : "awards"}${qty ? " × " + qty : ""}.`,
    settings.whatsapp,
  );
  useEffect(() => {
    if (active && window.matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });
  }, [active]);

  useEffect(() => {
    if (!active || !latest || quote) return;
    // Keep the start of the latest reply in view, even on a short phone screen.
    const area = log.current;
    const last = area.lastElementChild;
    area.scrollTop = last.offsetTop - 8;
  }, [latest, active, quote]);

  function ask(value) {
    const question = value.trim();
    if (!guide || !question) return;
    const response = guide.reply(question, latest?.context, { settings, currentId });
    setTurns(previous => [...previous.slice(-19), { key: (previous.at(-1)?.key || 0) + 1, question, ...response }]);
    setDraft("");
    input.current?.focus({ preventScroll: true });
  }

  function reset() {
    setTurns([]);
    setDraft("");
    log.current.scrollTop = 0;
    input.current?.focus({ preventScroll: true });
  }

  if (quote) return <GuideEnquiry {...quote} back={() => setQuote(null)} />;
  return <>
    <div className="aa-chat-log" ref={log} role="log" aria-label="Conversation" aria-live="polite">
      {!latest && <div className="aa-chat-welcome">
        <h2>What’s the <em>occasion?</em></h2>
        <p>Tell me about your event and how many awards you need. I’ll find designs in our collection.</p>
        {current && <Result product={current} onNavigate={onNavigate} />}
        <div className="aa-chat-starters">
          <button type="button" disabled={!guide} onClick={() => ask("Help me choose")}><Trophy size={17} />Help me choose<ChevronRight size={15} /></button>
          {(current ? [[Trophy, "Get a quote for this award"], [PenLine, "Can you engrave our logo?"]] : starters).map(([Icon, label]) =>
            <button type="button" key={label} disabled={!guide} onClick={() => ask(label)}>
              <Icon size={17} strokeWidth={1.65} />{label}<ChevronRight size={15} />
            </button>
          )}
        </div>
      </div>}
      {turns.map(turn => {
        const products = turn.ids.map(id => guide?.byId.get(id)).filter(Boolean);
        return <div className="aa-chat-turn" key={turn.key}>
          <div className="aa-chat-question" dir="auto">{turn.question}</div>
          <p lang={turn.context.lang === 2 ? "hi" : turn.context.lang === 1 ? "hi-Latn" : "en"}>{turn.message}</p>
          {turn.link && <ReplyLink link={turn.link} onNavigate={onNavigate} />}
          {turn === latest && turn.options?.map(option => <button className="aa-chat-more" type="button" key={option} onClick={() => ask(option)}>{option}</button>)}
          {turn.unanswered && <ShareQuestion question={turn.question} />}
          {turn.browse && <button type="button" className="aa-chat-more" onClick={() => ask(turn.browse)}>{turn.browse}</button>}
          {turn.categories && <div className="aa-chat-categories">
            {turn.categories.map(item => <button type="button" key={item.slug} onClick={() => ask(item.name)}>
              <span>{item.name}</span><small>{item.count}</small><ChevronRight size={14} aria-hidden="true" />
            </button>)}
          </div>}
          {turn.quantity && products.length > 0 && <small className="aa-chat-qty">Enquiry quantity · {turn.quantity}</small>}
          {products.length > 0 && <div className="aa-chat-list">
            {products.map(product => {
              const quantity = turn.quantities?.[product.id] ?? turn.quantity;
              const facts = [guide.labels.get(product.category), product.material, product.size]
                .filter(value => value && !/^multiple|contact for/i.test(value));
              return <div className="aa-choice" key={product.id}>
                <Result product={product} quantity={quantity} onNavigate={onNavigate} />
                {turn.compare && <p>{facts.join(" · ")} {product.minOrder && " · Min. " + product.minOrder}</p>}
                <button type="button" className="aa-chat-link" onClick={() => setQuote({ product, quantity, occasion: turn.context.occasion })}>
                  Request quote here {quantity ? "× " + quantity : ""}
                </button>
              </div>;
            })}
          </div>}
          {turn === latest && products.length > 1 && !turn.compare && <button type="button" className="aa-chat-more" onClick={() => ask("Compare first and second")}>Compare first two</button>}
          {guide && turn.ids.length > products.length && <p>Some designs are no longer in the catalogue. Please search again.</p>}
          {turn === latest && turn.hasMore && <button type="button" className="aa-chat-more" onClick={() => ask(["Show more", "Aur dikhao", "और दिखाओ"][turn.context.lang])}>Show more</button>}
        </div>;
      })}
    </div>
    <div className="aa-chat-bottom">
      {!guide && <p role="status">Loading awards…</p>}
      {guide && !guide.byId.size && <p role="status">Catalogue unavailable. <button type="button" onClick={retry}>Try again</button></p>}
      <form onSubmit={event => { event.preventDefault(); ask(draft); }}>
        <input value={draft} ref={input} aria-label="Ask about awards" placeholder="Ask in English, Hindi or Hinglish" autoComplete="off" maxLength={360} onChange={event => setDraft(event.target.value)} />
        <button type="submit" aria-label="Send question" disabled={!guide || !draft.trim()}><ArrowUp size={20} strokeWidth={2} /></button>
      </form>
      <div className="aa-chat-actions">
        {handoff.startsWith("https://")
          ? <a href={handoff} target="_blank" rel="noreferrer"><MessageCircle size={14} />Talk to our team</a>
          : <Link prefetch={false} onClick={onNavigate} to={selected ? productEnquiryHref(selected, qty) : "/contact"}><MessageCircle size={14} />Talk to our team</Link>}
        {latest && <button type="button" onClick={reset}><RefreshCw size={12} />Start over</button>}
      </div>
    </div>
  </>;
}
