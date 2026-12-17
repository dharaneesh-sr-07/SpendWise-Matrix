import {
  useEffect,
  useMemo,
  useRef,
  useState,
  Children,
  cloneElement,
  isValidElement
} from "react";
import CoinFlip from "./CoinFlip";
import { PayPalButtons, usePayPalScriptReducer } from "@paypal/react-paypal-js";
import {
  Activity, ArrowDownLeft, ArrowUpRight, MessageCircle, ChartNoAxesColumn,
  CreditCard, LayoutDashboard, LoaderCircle, Plus, RefreshCw,
  ShieldCheck, Trash2, Wallet, X, Sparkles, Target, CalendarDays,
  Mic, Square, Volume2, Languages, Send
} from "lucide-react";
import { api } from "./api.js";
import {
  LANGUAGES,
  getInitialLanguage,
  saveLanguage,
  translate
} from "./i18n.js";
const categories = ["Food", "Transport", "Shopping", "Bills", "Entertainment", "Health", "Education", "Salary", "Other"];

const money = (value, currency = "INR") => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency,
  maximumFractionDigits: 2
}).format(Number(value) || 0);

const today = new Date().toISOString().slice(0, 10);

function StatCard({ icon: Icon, label, value, note, tone = "" }) {
  return <article className="stat-card">
    <div className={`stat-icon ${tone}`}><Icon size={20} /></div>
    <p className="muted stat-label">{label}</p>
    <h2>{value}</h2>
    <span className="stat-note">{note}</span>
  </article>;
}

function PayPalPanel({ onMessage }) {
  const [{ isPending, isRejected }] = usePayPalScriptReducer();

  return <section className="panel paypal-panel">
    <div className="panel-heading">
      <div>
        <span className="eyebrow">SANDBOX DEMO</span>
        <h2>PayPal test checkout</h2>
      </div>
      <div className="paypal-mark">PayPal</div>
    </div>

    <p className="muted">
      Try a fixed <strong>$5.00 USD</strong> test payment.
      This is a demo checkout, not a payment for a recorded expense.
    </p>

    {isPending && <p className="muted inline-status">
      <LoaderCircle className="spin" size={16} /> Loading PayPal…
    </p>}

    {isRejected && <p className="error-text">
      PayPal SDK failed to load. Check the frontend Sandbox Client ID in the root .env file and restart Vite.
    </p>}

    {!isPending && !isRejected && <PayPalButtons
      style={{ layout: "vertical", shape: "rect", label: "paypal" }}
      createOrder={async () => {
        const order = await api.createPayPalOrder();
        return order.id;
      }}
      onApprove={async (data) => {
        try {
          const result = await api.capturePayPalOrder(data.orderID);
          onMessage(`Sandbox payment result: ${result.status}.`);
        } catch (error) {
          onMessage(error.message, true);
        }
      }}
      onError={(error) => {
        console.error("PayPal checkout error", error);
        onMessage("PayPal checkout failed. Check backend logs and Sandbox credentials.", true);
      }}
    />}

    <p className="tiny muted">
      <ShieldCheck size={13} /> Sandbox only — no real money is charged.
    </p>
  </section>;
}

function TranslateTree({ children, language }) {
  return Children.map(children, (child) => {
    if (typeof child === "string") {
      return translate(child, language);
    }

    if (!isValidElement(child)) {
      return child;
    }

    const props = {};

    ["placeholder", "title", "aria-label", "label", "note"].forEach((key) => {
      if (typeof child.props[key] === "string") {
        props[key] = translate(child.props[key], language);
      }
    });

    if (child.props.children) {
      props.children = (
        <TranslateTree language={language}>
          {child.props.children}
        </TranslateTree>
      );
    }

    return cloneElement(child, props);
  });
}

export default function App() {
    const [language, setLanguage] = useState(getInitialLanguage);

  function handleLanguageChange(event) {
    const selectedLanguage = event.target.value;
    setLanguage(selectedLanguage);
    saveLanguage(selectedLanguage);
  }

  const t = (text) => translate(language, text);
  const [transactions, setTransactions] = useState([]);
  const [budget, setBudget] = useState(15000);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState(false);
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // AI Assistant voice state
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState("");
  const [voiceLanguageCode, setVoiceLanguageCode] = useState("en-IN");
  const [originalTranscript, setOriginalTranscript] = useState("");
  const [englishTranscript, setEnglishTranscript] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [speakingMessage, setSpeakingMessage] = useState(false);

  // Separate Transactions voice state
  const [txRecording, setTxRecording] = useState(false);
  const [txTranscribing, setTxTranscribing] = useState(false);
  const [txParsing, setTxParsing] = useState(false);
  const [txVoiceError, setTxVoiceError] = useState("");
  const [txVoiceLanguage, setTxVoiceLanguage] = useState("");
  const [txOriginalTranscript, setTxOriginalTranscript] = useState("");
  const [txEnglishTranscript, setTxEnglishTranscript] = useState("");
  const [txDraft, setTxDraft] = useState(null);
  const [txSaving, setTxSaving] = useState(false);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const streamRef = useRef(null);

  const txMediaRecorderRef = useRef(null);
  const txAudioChunksRef = useRef([]);
  const txStreamRef = useRef(null);

  // Savings planner state
  const [savingsGoals, setSavingsGoals] = useState([]);
  const [goalForm, setGoalForm] = useState({
    name: "Emergency fund",
    targetAmount: "5000",
    savedAmount: "0",
    targetDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  });
  const [goalSaving, setGoalSaving] = useState(false);
  const [savingsAdvice, setSavingsAdvice] = useState({});
  const [adviceLoading, setAdviceLoading] = useState(null);

  // Spending analyzer state
  const [analysis, setAnalysis] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);

  // Gold and Silver rate states
  const [metalRates, setMetalRates] = useState(null);
  const [metalRatesLoading, setMetalRatesLoading] = useState(false);
  const [metalRatesError, setMetalRatesError] = useState("");

  const [budgetDraft, setBudgetDraft] = useState("15000");
  const [form, setForm] = useState({
    title: "",
    amount: "",
    type: "expense",
    category: "Food",
    date: today
  });

  const notify = (text, isError = false) => {
    setMessage(text);
    setMessageError(isError);
    window.setTimeout(() => setMessage(""), 5000);
  };

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [rows, budgetData, goals] = await Promise.all([
        api.transactions(),
        api.budget(),
        api.savingsGoals()
      ]);

      setTransactions(rows);
      setSavingsGoals(goals);
      setBudget(budgetData.amount);
      setBudgetDraft(String(budgetData.amount));
    } catch (err) {
      setError(`${err.message}. Is the backend running?`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();

    return () => {
      [mediaRecorderRef, txMediaRecorderRef].forEach((ref) => {
        if (ref.current?.state === "recording") {
          ref.current.stop();
        }
      });

      [streamRef, txStreamRef].forEach((ref) => {
        if (ref.current) {
          ref.current.getTracks().forEach((track) => track.stop());
        }
      });

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const totals = useMemo(() => transactions.reduce((acc, tx) => {
    if (tx.type === "income") {
      acc.income += Number(tx.amount);
    } else {
      acc.expenses += Number(tx.amount);
    }
    return acc;
  }, { income: 0, expenses: 0 }), [transactions]);

  const categoryTotals = useMemo(() => {
    const grouped = {};

    transactions.filter((tx) => tx.type === "expense").forEach((tx) => {
      grouped[tx.category] = (grouped[tx.category] || 0) + Number(tx.amount);
    });

    return Object.entries(grouped).sort((a, b) => b[1] - a[1]);
  }, [transactions]);

  const monthExpenses = useMemo(() => transactions.filter((tx) =>
    tx.type === "expense" && tx.date.slice(0, 7) === today.slice(0, 7)
  ).reduce((sum, tx) => sum + Number(tx.amount), 0), [transactions]);

  // ==========================================
  // TRANSACTIONS
  // ==========================================

  async function addTransaction(event) {
    event.preventDefault();
    setSaving(true);

    try {
      const created = await api.addTransaction(form);

      setTransactions((current) =>
        [created, ...current].sort(
          (a, b) => b.date.localeCompare(a.date) || b.id - a.id
        )
      );

      setForm({
        title: "",
        amount: "",
        type: "expense",
        category: "Food",
        date: today
      });

      setShowForm(false);
      notify("Transaction saved to SQLite.");
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  }

  async function removeTransaction(id) {
    try {
      await api.deleteTransaction(id);

      setTransactions((current) =>
        current.filter((tx) => tx.id !== id)
      );

      notify("Transaction deleted.");
    } catch (err) {
      notify(err.message, true);
    }
  }

  // ==========================================
  // VOICE TRANSACTION ENTRY
  // ==========================================

  function resetTransactionVoice() {
    setTxVoiceError("");
    setTxVoiceLanguage("");
    setTxOriginalTranscript("");
    setTxEnglishTranscript("");
    setTxDraft(null);
  }

  async function startTransactionVoiceRecording() {
    resetTransactionVoice();

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setTxVoiceError(
        "Voice recording is not supported. Please use an updated Chrome browser."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true
      });

      txStreamRef.current = stream;
      txAudioChunksRef.current = [];

      const supportedTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4"
      ];

      const mimeType = supportedTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      txMediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          txAudioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        setTxVoiceError("Recording failed. Please try again.");
        setTxRecording(false);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.onstop = async () => {
        setTxRecording(false);

        stream.getTracks().forEach((track) => track.stop());
        txStreamRef.current = null;

        const audioBlob = new Blob(txAudioChunksRef.current, {
          type: recorder.mimeType || "audio/webm"
        });

        if (!audioBlob.size) {
          setTxVoiceError("No audio was recorded. Please try again.");
          return;
        }

        await processTransactionVoice(audioBlob);
      };

      recorder.start();
      setTxRecording(true);
    } catch (err) {
      console.error("Transaction microphone error:", err);
      setTxVoiceError(
        "Microphone permission was denied or unavailable. Please allow microphone access."
      );
    }
  }

  function stopTransactionVoiceRecording() {
    const recorder = txMediaRecorderRef.current;

    if (recorder && recorder.state === "recording") {
      recorder.stop();
    }
  }

  async function processTransactionVoice(audioBlob) {
    setTxTranscribing(true);
    setTxVoiceError("");

    try {
      const result = await api.transcribeAudio(audioBlob);

      setTxVoiceLanguage(result.detectedLanguage || "Unknown");
      setTxOriginalTranscript(result.originalText || "");
      setTxEnglishTranscript(result.englishText || "");

      if (!result.englishText?.trim()) {
        setTxVoiceError("I couldn't understand the recording. Please try again.");
      }
    } catch (err) {
      console.error("Transaction transcription error:", err);
      setTxVoiceError(err.message || "Voice transcription failed.");
    } finally {
      setTxTranscribing(false);
    }
  }

  async function prepareTransactionDraft() {
    const text = txEnglishTranscript.trim();

    if (!text || txParsing) return;

    setTxParsing(true);
    setTxVoiceError("");
    setTxDraft(null);

    try {
      const result = await api.parseTransaction(text, today);
      const draft = result.transaction || result.draft || result;

      const normalized = {
        title: String(draft.title || ""),
        amount: String(draft.amount ?? ""),
        type: draft.type === "income" ? "income" : "expense",
        category: categories.includes(draft.category)
          ? draft.category
          : "Other",
        date: /^\d{4}-\d{2}-\d{2}$/.test(draft.date || "")
          ? draft.date
          : today
      };

      if (
        !normalized.title ||
        !Number.isFinite(Number(normalized.amount)) ||
        Number(normalized.amount) <= 0
      ) {
        throw new Error(
          "I couldn't identify a valid transaction. Please say the amount and what it was for."
        );
      }

      setTxDraft(normalized);
    } catch (err) {
      console.error("Transaction parsing error:", err);
      setTxVoiceError(err.message || "Could not prepare the transaction.");
    } finally {
      setTxParsing(false);
    }
  }

  async function confirmVoiceTransaction() {
    if (!txDraft || txSaving) return;

    const amount = Number(txDraft.amount);

    if (
      !txDraft.title.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 100000000 ||
      !categories.includes(txDraft.category) ||
      !["income", "expense"].includes(txDraft.type) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(txDraft.date)
    ) {
      setTxVoiceError("Please check the transaction details before saving.");
      return;
    }

    setTxSaving(true);
    setTxVoiceError("");

    try {
      const created = await api.addTransaction({
        ...txDraft,
        title: txDraft.title.trim(),
        amount
      });

      setTransactions((current) =>
        [created, ...current].sort(
          (a, b) => b.date.localeCompare(a.date) || b.id - a.id
        )
      );

      resetTransactionVoice();
      notify("Voice transaction saved to SQLite.");
    } catch (err) {
      setTxVoiceError(err.message || "Could not save the transaction.");
    } finally {
      setTxSaving(false);
    }
  }

  // ==========================================
  // BUDGET
  // ==========================================

  async function loadMetalRates(force = false) {
    setMetalRatesLoading(true);
    setMetalRatesError("");

    try {
      const result = await api.metalRates(force);
      setMetalRates(result);
    } catch (error) {
      console.error("Metal rates error:", error);
      setMetalRatesError(error.message || "Unable to load metal rates.");
    } finally {
      setMetalRatesLoading(false);
    }
  }

  useEffect(() => {
    loadMetalRates();

    const interval = window.setInterval(() => {
      loadMetalRates();
    }, 10 * 60 * 1000);

    return () => window.clearInterval(interval);
  }, []);

  async function saveBudget(event) {
    event.preventDefault();

    try {
      const result = await api.setBudget(Number(budgetDraft));
      setBudget(result.amount);
      notify("Monthly budget saved.");
    } catch (err) {
      notify(err.message, true);
    }
  }

  // ==========================================
  // SPENDING ANALYZER
  // ==========================================

  async function runSpendingAnalysis() {
    setAnalysisLoading(true);

    try {
      setAnalysis(await api.spendingAnalysis());
    } catch (err) {
      notify(err.message, true);
    } finally {
      setAnalysisLoading(false);
    }
  }

  // ==========================================
  // SAVINGS PLANNER
  // ==========================================

  async function createSavingsGoal(event) {
    event.preventDefault();
    setGoalSaving(true);

    try {
      const created = await api.addSavingsGoal({
        name: goalForm.name,
        targetAmount: Number(goalForm.targetAmount),
        savedAmount: Number(goalForm.savedAmount),
        targetDate: goalForm.targetDate
      });

      setSavingsGoals((current) =>
        [...current, created].sort(
          (a, b) => a.target_date.localeCompare(b.target_date)
        )
      );

      setGoalForm({
        name: "",
        targetAmount: "",
        savedAmount: "0",
        targetDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
      });

      notify("Savings goal saved to SQLite.");
    } catch (err) {
      notify(err.message, true);
    } finally {
      setGoalSaving(false);
    }
  }

  async function updateGoalProgress(goal) {
    const entered = window.prompt(
      `Enter total amount saved for ${goal.name} (₹):`,
      String(goal.saved_amount)
    );

    if (entered === null) return;

    const amount = Number(entered);

    if (
      !Number.isFinite(amount) ||
      amount < 0 ||
      amount > Number(goal.target_amount)
    ) {
      return notify("Enter a valid amount not greater than the goal target.", true);
    }

    try {
      const updated = await api.updateSavingsGoal(goal.id, amount);

      setSavingsGoals((current) =>
        current.map((item) => item.id === goal.id ? updated : item)
      );

      setSavingsAdvice((current) => ({
        ...current,
        [goal.id]: null
      }));

      notify("Savings progress updated.");
    } catch (err) {
      notify(err.message, true);
    }
  }

  async function removeGoal(id) {
    try {
      await api.deleteSavingsGoal(id);

      setSavingsGoals((current) =>
        current.filter((goal) => goal.id !== id)
      );

      notify("Savings goal deleted.");
    } catch (err) {
      notify(err.message, true);
    }
  }

  async function getSavingsAdvice(goal) {
    setAdviceLoading(goal.id);

    try {
      const result = await api.savingsAdvice({
        name: goal.name,
        targetAmount: Number(goal.target_amount),
        savedAmount: Number(goal.saved_amount),
        targetDate: goal.target_date
      });

      setSavingsAdvice((current) => ({
        ...current,
        [goal.id]: result
      }));
    } catch (err) {
      notify(err.message, true);
    } finally {
      setAdviceLoading(null);
    }
  }

  // ==========================================
  // TEXT-TO-SPEECH
  // ==========================================

  function speakText(text, languageCode = "en-IN") {
    if (!("speechSynthesis" in window)) {
      notify("Your browser does not support voice playback.", true);
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = languageCode || "en-IN";
    utterance.rate = 0.95;
    utterance.pitch = 1;

    utterance.onstart = () => setSpeakingMessage(true);
    utterance.onend = () => setSpeakingMessage(false);
    utterance.onerror = () => setSpeakingMessage(false);

    window.speechSynthesis.speak(utterance);
  }

  // ==========================================
  // AI ASSISTANT VOICE RECORDING
  // ==========================================

  async function startVoiceRecording() {
    setVoiceError("");
    setOriginalTranscript("");
    setEnglishTranscript("");
    setVoiceLanguage("");

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setVoiceError(
        "Voice recording is not supported by this browser. Please use an updated Chrome browser."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true
      });

      streamRef.current = stream;
      audioChunksRef.current = [];

      const supportedTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4"
      ];

      const mimeType = supportedTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        setVoiceError("Recording failed. Please try again.");
        setRecording(false);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.onstop = async () => {
        setRecording(false);

        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;

        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm"
        });

        if (!audioBlob.size) {
          setVoiceError("No audio was recorded. Please try again.");
          return;
        }

        await processVoiceRecording(audioBlob);
      };

      recorder.start();
      setRecording(true);
    } catch (err) {
      console.error("Microphone error:", err);
      setVoiceError(
        "Microphone permission was denied or unavailable. Please allow microphone access in your browser."
      );
    }
  }

  function stopVoiceRecording() {
    const recorder = mediaRecorderRef.current;

    if (recorder && recorder.state === "recording") {
      recorder.stop();
    }
  }

  // ==========================================
  // AI ASSISTANT TRANSCRIPTION AND TRANSLATION
  // ==========================================

  async function processVoiceRecording(audioBlob) {
    setTranscribing(true);
    setVoiceError("");

    try {
      const result = await api.transcribeAudio(audioBlob);

      setVoiceLanguage(result.detectedLanguage || "Unknown");
      setVoiceLanguageCode(result.languageCode || "en-IN");
      setOriginalTranscript(result.originalText || "");
      setEnglishTranscript(result.englishText || "");

      if (!result.englishText) {
        setVoiceError("I couldn't understand the recording. Please try again.");
      }
    } catch (err) {
      console.error("Transcription error:", err);
      setVoiceError(err.message || "Voice transcription failed.");
    } finally {
      setTranscribing(false);
    }
  }

  // ==========================================
  // SEND CONFIRMED VOICE MESSAGE TO GEMINI
  // ==========================================

  async function sendVoiceMessage() {
    const question = englishTranscript.trim();

    if (!question || chatLoading) return;

    const language = voiceLanguage || "English";
    const languageCode = voiceLanguageCode || "en-IN";

    setChatMessages((current) => [
      ...current,
      {
        role: "user",
        text: originalTranscript || question,
        translation: question,
        language
      }
    ]);

    setEnglishTranscript("");
    setOriginalTranscript("");
    setVoiceLanguage("");
    setVoiceError("");
    setChatLoading(true);

    try {
      const result = await api.assistantChat(question, language);
      const reply = result.reply || "No answer was returned.";

      setChatMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: reply,
          language,
          languageCode
        }
      ]);

      speakText(reply, languageCode);
    } catch (err) {
      setChatMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: `Sorry, I couldn't answer: ${err.message}`
        }
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  // ==========================================
  // NORMAL TYPED CHAT
  // ==========================================

  async function sendChatMessage(event) {
    event.preventDefault();

    const question = chatInput.trim();

    if (!question || chatLoading) return;

    setChatMessages((current) => [
      ...current,
      { role: "user", text: question }
    ]);

    setChatInput("");
    setChatLoading(true);

    try {
      const result = await api.assistantChat(question);

      setChatMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: result.reply || "No answer was returned."
        }
      ]);
    } catch (err) {
      setChatMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: `Sorry, I couldn't answer: ${err.message}`
        }
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  // ==========================================
  // NAVIGATION
  // ==========================================

  const navItems = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Transactions", icon: Activity },
    { name: "Budget", icon: Wallet },
    { name: "Spending Analyzer", icon: ChartNoAxesColumn },
    { name: "Savings Planner", icon: Target },
    { name: "AI Assistant", icon: MessageCircle }
  ];

  return (
  <TranslateTree language={language}>
    <div className="app-shell">

<style>{`
  /* Savings Race Game */

  .goal-race {
    margin: 22px 0;
    padding: 18px;
    border-radius: 16px;
    background: #f7faf9;
    border: 1px solid #e4eee9;
    overflow: hidden;
  }

  .race-heading {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    margin-bottom: 24px;
    font-size: 14px;
  }

  .race-heading span {
    color: #0d9870;
    font-weight: 700;
  }

  .race-road {
    height: 28px;
    position: relative;
    border-radius: 20px;
    background: repeating-linear-gradient(
      90deg,
      #303b43 0px,
      #303b43 24px,
      #3d4952 24px,
      #3d4952 48px
    );
    border: 2px solid #26343c;
    margin: 30px 8px 22px;
  }

  .race-road::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    border-top: 2px dashed rgba(255,255,255,0.65);
  }

  .race-road-fill {
    position: absolute;
    left: 0;
    top: 0;
    height: 100%;
    border-radius: 20px;
    background: linear-gradient(90deg, #10b981, #a3e635);
    transition: width 1.2s cubic-bezier(.2,.8,.2,1);
    z-index: 1;
  }

  .race-checkpoint {
    position: absolute;
    top: 50%;
    width: 19px;
    height: 19px;
    border-radius: 50%;
    background: white;
    border: 3px solid #9ca3af;
    transform: translate(-50%, -50%);
    z-index: 3;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 8px;
    font-weight: 800;
    color: #64748b;
    transition: all .4s ease;
  }

  .race-checkpoint.reached {
    background: #10b981;
    border-color: white;
    color: white;
    box-shadow: 0 0 0 4px rgba(16,185,129,.2);
  }

.race-coin {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -65%);
  font-size: 29px;
  z-index: 5;
  transition: left 1.2s cubic-bezier(.2,.8,.2,1);
  animation: coinBounce .8s ease-in-out infinite alternate;
  filter: drop-shadow(0 3px 3px rgba(0,0,0,.25));
}

  .race-finish {
    position: absolute;
    right: -12px;
    top: -28px;
    font-size: 24px;
    z-index: 4;
  }

  .race-labels {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    font-size: 10px;
    color: #64748b;
    font-weight: 700;
  }

  .race-labels strong {
    color: #059669;
    text-align: center;
    font-size: 12px;
  }

  .race-victory {
    margin-top: 18px;
    padding: 14px;
    border-radius: 12px;
    background: #dcfce7;
    color: #047857;
    text-align: center;
    font-weight: 800;
    animation: victoryPop .6s ease both;
  }

  .goal-race.is-finished {
    border-color: #10b981;
    background: #f0fdf4;
  }

 @keyframes coinBounce {
  from {
    margin-top: -3px;
    rotate: -8deg;
  }
  to {
    margin-top: 3px;
    rotate: 8deg;
  }
}
  @keyframes victoryPop {
    0% {
      opacity: 0;
      transform: scale(.85);
    }
    70% {
      transform: scale(1.04);
    }
    100% {
      opacity: 1;
      transform: scale(1);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .race-car,
    .race-road-fill,
    .race-checkpoint,
    .race-victory {
      animation: none !important;
      transition: none !important;
    }
  }
`}</style>

<style>{`
  /* ==================================
     SPENDWISE AI - SMOOTH ANIMATIONS
     ================================== */

  @keyframes swPageEnter {
    from {
      opacity: 0;
      transform: translateY(12px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes swFadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes swSlideIn {
    from {
      opacity: 0;
      transform: translateX(16px);
    }
    to {
      opacity: 1;
      transform: translateX(0);
    }
  }

  @keyframes swScaleIn {
    from {
      opacity: 0;
      transform: scale(0.97);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }

  @keyframes swFloat {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-5px); }
  }

  @keyframes swPulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.65; }
  }

  @keyframes swSpin {
    to { transform: rotate(360deg); }
  }

  @keyframes swProgress {
    from { transform: scaleX(0); }
    to { transform: scaleX(1); }
  }

  /* Smooth page content entrance */
  .app-shell .main-area > * {
    animation: swPageEnter 0.55s ease both;
  }

  /* Cards */
  .app-shell .stat-card,
  .app-shell .panel {
    animation: swScaleIn 0.55s ease both;
    transition:
      transform 0.35s ease,
      box-shadow 0.35s ease;
  }

  .app-shell .stat-card:hover,
  .app-shell .panel:hover {
    transform: translateY(-4px);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.07);
  }

  /* Stagger card entrances */
  .app-shell .stat-card:nth-child(1) { animation-delay: 0.05s; }
  .app-shell .stat-card:nth-child(2) { animation-delay: 0.10s; }
  .app-shell .stat-card:nth-child(3) { animation-delay: 0.15s; }
  .app-shell .stat-card:nth-child(4) { animation-delay: 0.20s; }

  .app-shell .panel:nth-child(1) { animation-delay: 0.05s; }
  .app-shell .panel:nth-child(2) { animation-delay: 0.10s; }
  .app-shell .panel:nth-child(3) { animation-delay: 0.15s; }

  /* Sidebar navigation */
  .app-shell .nav-item {
    transition:
      transform 0.28s ease,
      background-color 0.28s ease,
      box-shadow 0.28s ease;
  }

  .app-shell .nav-item:hover {
    transform: translateX(5px);
  }

  .app-shell .nav-item:active {
    transform: scale(0.98);
  }

  /* Buttons */
  .app-shell button {
    transition:
      transform 0.22s ease,
      filter 0.22s ease,
      box-shadow 0.22s ease;
  }

  .app-shell button:hover:not(:disabled) {
    filter: brightness(1.04);
  }

  .app-shell button:active:not(:disabled) {
    transform: scale(0.97);
  }

  /* Inputs and form controls */
  .app-shell input,
  .app-shell textarea,
  .app-shell select {
    transition:
      border-color 0.25s ease,
      box-shadow 0.25s ease;
  }

  /* AI assistant messages */
  .app-shell .chat-message {
    animation: swSlideIn 0.4s ease both;
  }

  /* AI icons */
  .app-shell .ai-icon {
    animation: swFloat 3s ease-in-out infinite;
  }

  /* Voice recording indicator */
  .app-shell .recording-dot {
    animation: swPulse 1.2s ease-in-out infinite;
  }

  /* Charts and progress bars */
  .app-shell .bar-fill {
    transform-origin: left;
    animation: swProgress 1s ease both;
  }

  /* Loading indicators */
  .app-shell .spin {
    animation: swSpin 1s linear infinite;
  }

  /* Toast notifications */
  .app-shell .toast {
    animation: swSlideIn 0.35s ease both;
  }

  /* Smooth image and icon hover */
  .app-shell img,
  .app-shell svg {
    transition: transform 0.25s ease;
  }

  /* Keep the design accessible */
  @media (prefers-reduced-motion: reduce) {
    .app-shell *,
    .app-shell *::before,
    .app-shell *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
`}</style>


<style>{`
  /* Smooth entrance animation */
  @keyframes swFadeUp {
    from {
      opacity: 0;
      transform: translateY(18px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes swFadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  /* Floating animation */
  @keyframes swFloat {
    0%, 100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-6px);
    }
  }

  /* Animated progress bars */
  @keyframes swBarGrow {
    from { transform: scaleX(0); }
    to { transform: scaleX(1); }
  }

  /* Voice recording pulse */
  @keyframes swPulse {
    0%, 100% {
      box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.1);
    }
    50% {
      box-shadow: 0 0 0 9px rgba(16, 185, 129, 0.18);
    }
  }

  /* Dashboard cards */
  .app-shell .stat-card {
    animation: swFadeUp 0.65s ease both;
    transition: transform 0.3s ease, box-shadow 0.3s ease;
  }

  .app-shell .stat-card:hover {
    transform: translateY(-6px);
    box-shadow: 0 12px 25px rgba(0,0,0,0.09);
  }

  /* Panels */
  .app-shell .panel {
    animation: swFadeUp 0.7s ease both;
    transition: box-shadow 0.3s ease;
  }

  .app-shell .panel:hover {
    box-shadow: 0 8px 22px rgba(0,0,0,0.045);
  }

  /* Navigation */
  .app-shell .nav-item {
    transition: transform 0.25s ease,
                background-color 0.25s ease;
  }

  .app-shell .nav-item:hover {
    transform: translateX(5px);
  }

  /* Buttons */
  .app-shell button {
    transition: transform 0.2s ease,
                filter 0.2s ease;
  }

  .app-shell button:hover:not(:disabled) {
    filter: brightness(1.04);
  }

  .app-shell button:active:not(:disabled) {
    transform: scale(0.97);
  }

  /* AI assistant */
  .app-shell .ai-icon {
    animation: swFloat 3s ease-in-out infinite;
  }

  .app-shell .chat-message {
    animation: swFadeUp 0.35s ease both;
  }

  /* Voice recording */
  .app-shell .recording-dot {
    animation: swPulse 1.3s ease-in-out infinite;
  }

  /* Progress bars */
  .app-shell .bar-fill {
    transform-origin: left;
    animation: swBarGrow 1s ease both;
  }

  /* Loading icons */
  .app-shell .spin {
    animation: swSpin 1s linear infinite;
  }

  @keyframes swSpin {
    to { transform: rotate(360deg); }
  }

  /* Toast messages */
  .app-shell .toast {
    animation: swFadeUp 0.3s ease both;
  }

  /* Respect accessibility preferences */
  @media (prefers-reduced-motion: reduce) {
    .app-shell *,
    .app-shell *::before,
    .app-shell *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }
`}</style>

    <aside className="sidebar">
      <div className="brand">
        <img
          src="/spendwise-logo.jpeg"
          alt="SpendWise AI Logo"
          className="brand-logo"
        />

        <div className="brand-text">
          <strong>SpendWise <span>AI</span></strong>
          <small>Personal finance</small>
        </div>
      </div>

      <div className="nav-caption">WORKSPACE</div>

      <nav>
        {navItems.map(({ name, icon: Icon }) => (
          <button
            key={name}
            className={`nav-item ${activeTab === name ? "active" : ""}`}
            onClick={() => setActiveTab(name)}
          >
            <Icon size={18} />
            <span>{name}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="secure-note">
          <ShieldCheck size={17} />
          <span>By Dharaneesh S R<br /><small>SQLite + Sandbox</small></span>
        </div>
        <p>Spend smarter. Live better.</p>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div>
          <p className="muted breadcrumb">Personal finance / {activeTab}</p>
          <h1>{activeTab}</h1>
        </div>

        <div className="topbar-actions">
  <select
    className="language-selector"
    value={language}
    onChange={handleLanguageChange}
    aria-label="Select website language"
  >
    {LANGUAGES.map((item) => (
      <option key={item.code} value={item.code}>
        {item.label}
      </option>
    ))}
  </select>

  <span className="connection-pill">
    <span /> {t("Demo workspace")}
  </span>
        </div>
      </header>

      {message && <div className={`toast ${messageError ? "toast-error" : ""}`}>
        {message}
        <button onClick={() => setMessage("")} aria-label="Dismiss">
          <X size={16} />
        </button>
      </div>}

      {error && <div className="alert error-text">{error}</div>}

      {loading && <div className="panel empty-state">
        <LoaderCircle className="spin" size={22} /> Loading your SpendWise data…
      </div>}

      {!loading && <>
        {activeTab === "Dashboard" && <>
          <section className="welcome-card">
            <div className="welcome-copy">
              <span className="eyebrow light">YOUR MONEY, IN FOCUS</span>
              <h2>Make every rupee<br />work smarter.</h2>
              <p>Track spending, plan your budget, and discover better saving habits.</p>
              <button
                className="button button-light"
                onClick={() => {
                  setActiveTab("Transactions");
                  setShowForm(true);
                }}
              >
                <Plus size={17} /> Add transaction
              </button>
            </div>

            <div className="welcome-art">
              <div className="art-orbit orbit-one" />
              <div className="art-orbit orbit-two" />
              <div className="art-circle"><ChartNoAxesColumn size={62} /></div>
              <span className="art-chip">✦ smarter habits</span>
            </div>
          </section>

          <section className="stats-grid">
            <StatCard icon={ArrowDownLeft} label="TOTAL INCOME" value={money(totals.income)} note="All recorded income" tone="green" />
            <StatCard icon={ArrowUpRight} label="TOTAL EXPENSES" value={money(totals.expenses)} note="All recorded expenses" tone="orange" />
            <StatCard icon={Wallet} label="BALANCE" value={money(totals.income - totals.expenses)} note="Income minus expenses" tone="blue" />
            <StatCard icon={CreditCard} label="THIS MONTH" value={money(monthExpenses)} note="Expenses this month" tone="purple" />
          </section>

          <div className="content-grid">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">OVERVIEW</span>
                  <h2>Spending by category</h2>
                </div>
                <button className="text-button" onClick={() => setActiveTab("Transactions")}>
                  Transactions →
                </button>
              </div>

              {categoryTotals.length === 0
                ? <div className="empty-state">Add an expense to see your category breakdown.</div>
                : <div className="category-list">
                  {categoryTotals.slice(0, 6).map(([name, amount], index) => {
                    const percent = totals.expenses ? amount / totals.expenses * 100 : 0;

                    return <div className="category-row" key={name}>
                      <div className="category-top">
                        <span>{name}</span>
                        <strong>{money(amount)}</strong>
                      </div>
                      <div className="bar-track">
                        <div
                          className={`bar-fill bar-${index % 5}`}
                          style={{ width: `${Math.min(percent, 100)}%` }}
                        />
                      </div>
                      <small className="muted">{percent.toFixed(1)}% of all expenses</small>
                    </div>;
                  })}
                </div>}
            </section>

            <section className="panel budget-panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">MONTHLY PLAN</span>
                  <h2>Budget progress</h2>
                </div>
                <div className="round-icon"><Wallet size={18} /></div>
              </div>

              <div className="budget-number">
                {money(monthExpenses)}<span> / {money(budget)}</span>
              </div>

              <div className="bar-track budget-track">
                <div
                  className="bar-fill bar-budget"
                  style={{
                    width: `${budget > 0 ? Math.min(monthExpenses / budget * 100, 100) : monthExpenses ? 100 : 0}%`
                  }}
                />
              </div>

              <p className="muted">
                {budget > monthExpenses
                  ? `${money(budget - monthExpenses)} left in your monthly budget`
                  : "You've reached or exceeded your monthly budget."}
              </p>

              <button className="button button-outline full-width" onClick={() => setActiveTab("Budget")}>
                Manage budget
              </button>
            </section>
          </div>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">LATEST ACTIVITY</span>
                <h2>Recent transactions</h2>
              </div>
              <button className="text-button" onClick={() => setActiveTab("Transactions")}>
                View all →
              </button>
            </div>

            <TransactionList
              transactions={transactions.slice(0, 5)}
              onDelete={removeTransaction}
            />
          </section>

          <div className="paypal-game-layout">
  <PayPalPanel onMessage={notify} />
  <CoinFlip />
</div>
        </>}

        {activeTab === "Transactions" && <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR RECORDS</span>
              <h2>Transactions</h2>
            </div>
            <button className="button button-primary" onClick={() => setShowForm(!showForm)}>
              <Plus size={17} /> Add new
            </button>
          </div>

         
<div className="voice-transaction-content">

  <div className="voice-heading">
    <strong className="voice-heading-title">
      Add transaction using your voice
    </strong>
    <p className="voice-description">
      Speak naturally in Tamil, English, Hindi, Telugu, Malayalam or another language.
    </p>
  </div>

  <div className="voice-example">
    <span className="voice-example-label">EXAMPLE</span>
    <p>I spent 200 rupees on food today.</p>
    <p>நான் இன்று உணவுக்கு 200 ரூபாய் செலவு செய்தேன்</p>
  </div>

  {!txRecording ? (
    <button
      type="button"
      className="button button-primary voice-button"
      onClick={startTransactionVoiceRecording}
      disabled={txTranscribing || txParsing || txSaving}
    >
      <Mic size={18} />
      {txTranscribing ? "Processing voice…" : "Start transaction recording"}
    </button>
  ) : (
    <button
      type="button"
      className="button button-outline voice-button"
      onClick={stopTransactionVoiceRecording}
    >
      <Square size={17} /> Stop recording
    </button>
  )}

  {txRecording && (
    <p className="voice-recording-status">
      <span className="recording-dot" />
      Recording... Say the transaction, then press Stop recording.
    </p>
  )}

  {txTranscribing && (
    <p className="muted inline-status">
      <LoaderCircle className="spin" size={16} />
      Detecting your language and translating to English…
    </p>
  )}

  {txVoiceError && <p className="error-text">{txVoiceError}</p>}

  {txVoiceLanguage && (
    <div className="voice-result voice-transcript-result">

      <div className="detected-language">
        <span className="detected-language-label">DETECTED LANGUAGE</span>
        <span className="detected-language-value">{txVoiceLanguage}</span>
      </div>

      <div className="voice-transcript-grid">
        <div className="voice-field">
          <label htmlFor="original-voice-transcript">Original speech</label>
          <textarea
            id="original-voice-transcript"
            value={txOriginalTranscript}
            readOnly
            rows={5}
          />
        </div>

        <div className="voice-field">
          <label htmlFor="english-voice-translation">
            English translation — review or edit
          </label>
          <textarea
            id="english-voice-translation"
            value={txEnglishTranscript}
            onChange={(event) => {
              setTxEnglishTranscript(event.target.value);
              setTxDraft(null);
            }}
            rows={5}
            maxLength={5000}
            placeholder="Your English translation will appear here..."
          />
        </div>
      </div>

      <div className="voice-review-action">
        <button
          type="button"
          className="button button-primary"
          onClick={prepareTransactionDraft}
          disabled={!txEnglishTranscript.trim() || txParsing || txSaving}
        >
          {txParsing
            ? <><LoaderCircle className="spin" size={16} /> Preparing transaction…</>
            : "Review transaction details"}
        </button>
      </div>
    </div>
  )}

  {txDraft && (
    <div className="voice-result transaction-draft">
      <span className="eyebrow">REVIEW BEFORE SAVING</span>
      <h3>Transaction preview</h3>
      <p className="tiny muted">
        Check the details carefully. Nothing is saved until you press Confirm and save.
      </p>

      <div className="transaction-form">
        <label>
          Transaction name
          <input
            value={txDraft.title}
            maxLength={100}
            onChange={(event) => setTxDraft({
              ...txDraft,
              title: event.target.value
            })}
          />
        </label>

        <label>
          Amount (₹)
          <input
            type="number"
            min="0.01"
            max="100000000"
            step="0.01"
            value={txDraft.amount}
            onChange={(event) => setTxDraft({
              ...txDraft,
              amount: event.target.value
            })}
          />
        </label>

        <label>
          Type
          <select
            value={txDraft.type}
            onChange={(event) => setTxDraft({
              ...txDraft,
              type: event.target.value,
              category: event.target.value === "income" ? "Salary" : "Food"
            })}
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </label>

        <label>
          Category
          <select
            value={txDraft.category}
            onChange={(event) => setTxDraft({
              ...txDraft,
              category: event.target.value
            })}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </label>

        <label>
          Date
          <input
            type="date"
            value={txDraft.date}
            onChange={(event) => setTxDraft({
              ...txDraft,
              date: event.target.value
            })}
          />
        </label>
      </div>

      <div className="form-actions">
        <button
          type="button"
          className="button button-outline"
          onClick={() => setTxDraft(null)}
          disabled={txSaving}
        >
          Edit again
        </button>

        <button
          type="button"
          className="button button-primary"
          onClick={confirmVoiceTransaction}
          disabled={txSaving}
        >
          {txSaving ? "Saving…" : "Confirm and save"}
        </button>
      </div>
    </div>
  )}

  {(txVoiceLanguage || txDraft || txVoiceError) && (
    <button
      type="button"
      className="text-button"
      onClick={resetTransactionVoice}
      disabled={txRecording || txTranscribing || txParsing || txSaving}
    >
      Clear voice transaction
    </button>
  )}

</div>


          {/* EXISTING MANUAL TRANSACTION FORM */}
          {showForm && <form className="transaction-form" onSubmit={addTransaction}>
            <label>
              Transaction name
              <input
                required
                maxLength="100"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Groceries"
              />
            </label>

            <label>
              Amount (₹)
              <input
                required
                min="0.01"
                max="100000000"
                step="0.01"
                type="number"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="500"
              />
            </label>

            <label>
              Type
              <select
                value={form.type}
                onChange={(e) => setForm({
                  ...form,
                  type: e.target.value,
                  category: e.target.value === "income" ? "Salary" : "Food"
                })}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </label>

            <label>
              Category
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {categories.map((cat) => <option key={cat}>{cat}</option>)}
              </select>
            </label>

            <label>
              Date
              <input
                required
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </label>

            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button disabled={saving} className="button button-primary">
                {saving ? "Saving…" : "Save transaction"}
              </button>
            </div>
          </form>}

          <TransactionList transactions={transactions} onDelete={removeTransaction} />
        </section>}

       
{activeTab === "Budget" && (
  <div className="budget-page-layout">

    {/* LEFT SIDE - MONTHLY BUDGET */}
    <section className="panel monthly-budget-panel">
      <span className="eyebrow">STAY ON TRACK</span>
      <h2>Monthly budget</h2>
      <p className="muted">
        Set a spending limit for the current month.
      </p>

      <div className="budget-big">
        {money(monthExpenses)}
        <span> spent this month</span>
      </div>

      <div className="bar-track budget-track">
        <div
          className="bar-fill bar-budget"
          style={{
            width: `${
              budget
                ? Math.min((monthExpenses / budget) * 100, 100)
                : 0
            }%`
          }}
        />
      </div>

      <p>
        {budget
          ? `${(monthExpenses / budget * 100).toFixed(1)}% of budget used`
          : "Set a budget to track your progress."}
      </p>

      <form className="budget-form" onSubmit={saveBudget}>
        <label>
          Monthly budget (₹)
          <input
            type="number"
            min="0"
            step="1"
            value={budgetDraft}
            onChange={(e) => setBudgetDraft(e.target.value)}
            required
          />
        </label>

        <button className="button button-primary">
          Save budget
        </button>
      </form>
    </section>

    {/* RIGHT SIDE - GOLD AND SILVER */}
    <section className="metal-rates-column">

      {/* GOLD */}
      <div className="metal-card gold-card">
        <div className="metal-card-heading">
          <div className="metal-coin gold-coin">🪙</div>
          <div>
            <span className="eyebrow">PRECIOUS METAL</span>
            <h3>Gold Rate</h3>
            <span className="metal-location">Chennai · Retail</span>
          </div>
        </div>

        {metalRatesLoading && !metalRates ? (
          <p className="muted">Loading gold rates...</p>
        ) : metalRates?.gold ? (
          <>
            <div className="metal-rate-row">
              <span>24 Karat Gold / gram</span>
              <strong>{money(metalRates.gold.gold24k)}</strong>
            </div>
            <div className="metal-rate-row">
              <span>22 Karat Gold / gram</span>
              <strong>{money(metalRates.gold.gold22k)}</strong>
            </div>
          </>
        ) : (
          <p className="error-text">
            {metalRatesError || "Gold rates unavailable."}
          </p>
        )}

        <div className="metal-updated">
          <span><i className="live-dot" /> Live rates</span>
          <span>Gold</span>
        </div>
      </div>

      {/* SILVER */}
      <div className="metal-card silver-card">
        <div className="metal-card-heading">
          <div className="metal-coin silver-coin">🥈</div>
          <div>
            <span className="eyebrow">PRECIOUS METAL</span>
            <h3>Silver Rate</h3>
            <span className="metal-location">Chennai · Retail</span>
          </div>
        </div>

        {metalRatesLoading && !metalRates ? (
          <p className="muted">Loading silver rates...</p>
        ) : metalRates?.silver ? (
          <>
            <div className="metal-rate-row">
              <span>Silver / gram</span>
              <strong>{money(metalRates.silver.perGram)}</strong>
            </div>
            <div className="metal-rate-row">
              <span>Silver / kg</span>
              <strong>{money(metalRates.silver.perKg)}</strong>
            </div>
          </>
        ) : (
          <p className="error-text">
            {metalRatesError || "Silver rates unavailable."}
          </p>
        )}

        <div className="metal-updated">
          <span><i className="live-dot" /> Live rates</span>
          <span>Silver</span>
        </div>
      </div>

      <button
        className="button button-outline full-width"
        onClick={() => loadMetalRates(true)}
        disabled={metalRatesLoading}
      >
        <RefreshCw
          size={16}
          className={metalRatesLoading ? "spin" : ""}
        />
        {metalRatesLoading ? "Updating..." : "Refresh metal rates"}
      </button>

      <p className="tiny muted metal-disclaimer">
        Indicative Chennai retail prices. Jewellery making charges may be extra.
      </p>

    </section>
  </div>
)}


        {activeTab === "Spending Analyzer" && <div className="single-column wide-column">
          <section className="ai-hero">
            <div className="ai-icon"><Sparkles size={28} /></div>
            <span className="eyebrow light">GEMINI POWERED ANALYSIS</span>
            <h2>Understand your spending.</h2>
            <p>Analyze your recorded income and expenses, find your biggest categories, and discover practical ways to save.</p>
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">YOUR TRANSACTION DATA</span>
                <h2>Spending overview</h2>
              </div>
              <button
                className="button button-primary"
                onClick={runSpendingAnalysis}
                disabled={analysisLoading || transactions.length === 0}
              >
                <Sparkles size={16} />
                {analysisLoading ? "Analyzing…" : "Analyze with AI"}
              </button>
            </div>

            <div className="stats-grid analyzer-stats">
              <StatCard icon={ArrowDownLeft} label="RECORDED INCOME" value={money(totals.income)} note="All saved income" tone="green" />
              <StatCard icon={ArrowUpRight} label="RECORDED EXPENSES" value={money(totals.expenses)} note="All saved expenses" tone="orange" />
              <StatCard icon={Wallet} label="NET BALANCE" value={money(totals.income - totals.expenses)} note="Income minus expenses" tone="blue" />
            </div>

            <h3 className="subheading">Expense categories</h3>

            {categoryTotals.length === 0
              ? <div className="empty-state">Add expense transactions to see the analysis.</div>
              : <div className="category-list">
                {categoryTotals.map(([name, amount], index) => (
                  <div className="category-row" key={name}>
                    <div className="category-top">
                      <span>{name}</span>
                      <strong>{money(amount)}</strong>
                    </div>
                    <div className="bar-track">
                      <div
                        className={`bar-fill bar-${index % 5}`}
                        style={{
                          width: `${totals.expenses ? amount / totals.expenses * 100 : 0}%`
                        }}
                      />
                    </div>
                    <small className="muted">
                      {totals.expenses
                        ? (amount / totals.expenses * 100).toFixed(1)
                        : 0}% of recorded expenses
                    </small>
                  </div>
                ))}
              </div>}
          </section>

          {analysis && <section className="panel">
            <span className="eyebrow">PERSONALIZED AI REPORT</span>
            <h2>What Gemini found</h2>

            <div className="analysis-summary">
              <div><small>Total income</small><strong>{money(analysis.totalIncome)}</strong></div>
              <div><small>Total expenses</small><strong>{money(analysis.totalExpenses)}</strong></div>
              <div><small>Net balance</small><strong>{money(analysis.net)}</strong></div>
            </div>

            <div className="insight-text">{analysis.analysis}</div>
          </section>}
        </div>}

        {activeTab === "Savings Planner" && <div className="single-column wide-column">
          <section className="ai-hero">
            <div className="ai-icon"><Target size={28} /></div>
            <span className="eyebrow light">SMART SAVINGS GOALS</span>
            <h2>Turn your plans into progress.</h2>
            <p>Create a target, choose a deadline, and see the daily, weekly and monthly amount needed to reach it.</p>
          </section>

          <section className="panel">
            <span className="eyebrow">CREATE A GOAL</span>
            <h2>New savings goal</h2>

            <form className="goal-form" onSubmit={createSavingsGoal}>
              <label>
                Goal name
                <input
                  required
                  maxLength="80"
                  value={goalForm.name}
                  onChange={(e) => setGoalForm({ ...goalForm, name: e.target.value })}
                  placeholder="e.g. New laptop"
                />
              </label>

              <label>
                Target amount (₹)
                <input
                  required
                  type="number"
                  min="1"
                  step="0.01"
                  value={goalForm.targetAmount}
                  onChange={(e) => setGoalForm({ ...goalForm, targetAmount: e.target.value })}
                />
              </label>

              <label>
                Already saved (₹)
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={goalForm.savedAmount}
                  onChange={(e) => setGoalForm({ ...goalForm, savedAmount: e.target.value })}
                />
              </label>

              <label>
                Target date
                <input
                  required
                  type="date"
                  min={today}
                  value={goalForm.targetDate}
                  onChange={(e) => setGoalForm({ ...goalForm, targetDate: e.target.value })}
                />
              </label>

              <button className="button button-primary" disabled={goalSaving}>
                {goalSaving ? "Saving…" : "Save savings goal"}
              </button>
            </form>
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">YOUR PLAN</span>
                <h2>Saved goals</h2>
              </div>
              <span className="goal-count">{savingsGoals.length} goals</span>
            </div>

            {savingsGoals.length === 0
              ? <div className="empty-state">No savings goals yet. Create your first goal above.</div>
              : <div className="goal-list">
                {savingsGoals.map((goal) => {
                  const remaining = Math.max(
                    0,
                    Number(goal.target_amount) - Number(goal.saved_amount)
                  );

                  const days = Math.max(
                    1,
                    Math.ceil(
                      (new Date(`${goal.target_date}T00:00:00`) -
                        new Date(`${today}T00:00:00`)) / 86400000
                    )
                  );

                  const pct = Math.min(
                    100,
                    Number(goal.saved_amount) / Number(goal.target_amount) * 100
                  );

                  const advice = savingsAdvice[goal.id];

                  return <article className="goal-card" key={goal.id}>
                    <div className="goal-card-top">
                      <div>
                        <h3>{goal.name}</h3>
                        <small className="muted">
                          <CalendarDays size={13} /> Target: {goal.target_date} · {days} day(s) left
                        </small>
                      </div>

                      <button
                        className="delete-button"
                        onClick={() => removeGoal(goal.id)}
                        title="Delete goal"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="goal-amounts">
                      <strong>{money(goal.saved_amount)}</strong>
                      <span>of {money(goal.target_amount)}</span>
                      <b>{pct.toFixed(1)}%</b>
                    </div>

                   
<div className="bar-track goal-progress">
  <div className="bar-fill" style={{ width: `${pct}%` }} />
</div>

{/* SAVINGS RACE GAME */}
<div className={`goal-race ${pct >= 100 ? "is-finished" : ""}`}>
  <div className="race-heading">
    <strong>🏎️ Race to your goal</strong>
    <span>{pct.toFixed(0)}% completed</span>
  </div>

  <div className="race-road">
    <div
      className="race-road-fill"
      style={{ width: `${pct}%` }}
    />

    {[25, 50, 75].map((mark) => (
      <div
        key={mark}
        className={`race-checkpoint ${pct >= mark ? "reached" : ""}`}
        style={{ left: `${mark}%` }}
      >
        <span>{pct >= mark ? "✓" : mark}</span>
      </div>
    ))}

    <div
  className="race-coin"
  style={{ left: `${Math.min(pct, 96)}%` }}
>
  🪙
</div>

    <div className="race-finish">🏁</div>
  </div>

  <div className="race-labels">
    <span>START</span>
    <strong>
      {pct >= 100
        ? "🏆 FINISH LINE CROSSED!"
        : pct >= 75
        ? "🔥 Almost there!"
        : pct >= 50
        ? "⚡ Great progress!"
        : pct >= 25
        ? "🚀 Keep going!"
        : "💪 Your race begins!"}
    </strong>
    <span>GOAL</span>
  </div>

  {pct >= 100 && (
    <div className="race-victory">
      🎉 Congratulations! You reached your savings goal!
    </div>
  )}
</div>


                    <p className="muted goal-remaining">
                      {remaining > 0
                        ? `${money(remaining)} remaining · Save about ${money(remaining / days)} daily`
                        : "Goal completed! Great work."}
                    </p>

                    <div className="goal-actions">
                      <button className="button button-outline" onClick={() => updateGoalProgress(goal)}>
                        Update progress
                      </button>

                      <button
                        className="button button-primary"
                        onClick={() => getSavingsAdvice(goal)}
                        disabled={adviceLoading === goal.id}
                      >
                        <Sparkles size={15} />
                        {adviceLoading === goal.id ? "Thinking…" : "AI saving tips"}
                      </button>
                    </div>

                    {advice && <div className="goal-advice">
                      <div className="advice-rates">
                        <span>Daily <strong>{money(advice.daily)}</strong></span>
                        <span>Weekly <strong>{money(advice.weekly)}</strong></span>
                        <span>Monthly <strong>{money(advice.monthly)}</strong></span>
                      </div>
                      <p className="insight-text">{advice.advice}</p>
                    </div>}
                  </article>;
                })}
              </div>}
          </section>
        </div>}

        {activeTab === "AI Assistant" && <div className="single-column">
          <section className="ai-hero">
            <div className="ai-icon"><MessageCircle size={30} /></div>
            <span className="eyebrow light">YOUR PERSONAL AI</span>
            <h2>Ask me anything.</h2>
            <p>
              Speak or type in your language. I'll understand your question
              and reply in the language you speak.
            </p>
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">GEMINI POWERED</span>
                <h2>SpendWise AI Voice Assistant</h2>
              </div>

              <button
                className="text-button"
                onClick={() => {
                  setChatMessages([]);
                  setVoiceError("");
                  setEnglishTranscript("");
                  setOriginalTranscript("");
                  window.speechSynthesis?.cancel();
                }}
                disabled={chatLoading || recording || transcribing}
              >
                Clear chat
              </button>
            </div>

            <div className="chat-messages" aria-live="polite">
              {chatMessages.length === 0 && (
                <div className="empty-state">
                  <MessageCircle size={28} />
                  <p>Hi! I'm your AI assistant. What would you like help with?</p>
                  <p>You can type or press the microphone and speak in your language.</p>
                </div>
              )}

              {chatMessages.map((item, index) => (
                <div
                  key={index}
                  className={`chat-message ${item.role === "user" ? "chat-user" : "chat-ai"}`}
                >
                  <strong>
                    {item.role === "user" ? "You" : "SpendWise AI"}
                  </strong>

                  <p>{item.text}</p>

                  {item.translation && (
                    <p className="tiny muted">
                      English translation: {item.translation}
                    </p>
                  )}

                  {item.language && (
                    <p className="tiny muted">
                      Language: {item.language}
                    </p>
                  )}

                  {item.role === "assistant" && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => speakText(item.text, item.languageCode || "en-IN")}
                    >
                      <Volume2 size={15} /> Listen to answer
                    </button>
                  )}
                </div>
              ))}

              {chatLoading && (
                <p className="muted inline-status">
                  <LoaderCircle className="spin" size={16} />
                  Thinking…
                </p>
              )}
            </div>

            <div className="voice-panel">
              <div className="voice-heading">
                <Languages size={19} />
                <div>
                  <strong>Speak in your language</strong>
                  <p className="tiny muted">
                    Tamil, English, Hindi, Telugu, Malayalam and more.
                  </p>
                </div>
              </div>

              {!recording
                ? <button
                  type="button"
                  className="button button-primary voice-button"
                  onClick={startVoiceRecording}
                  disabled={transcribing || chatLoading}
                >
                  <Mic size={19} />
                  {transcribing ? "Processing voice…" : "Start speaking"}
                </button>
                : <button
                  type="button"
                  className="button button-outline voice-button"
                  onClick={stopVoiceRecording}
                >
                  <Square size={17} />
                  Stop recording
                </button>}

              {recording && (
                <p className="voice-recording-status">
                  <span className="recording-dot" />
                  Recording... Speak now, then press Stop recording.
                </p>
              )}

              {transcribing && (
                <p className="muted inline-status">
                  <LoaderCircle className="spin" size={16} />
                  Detecting language and translating your speech…
                </p>
              )}

              {voiceError && <p className="error-text">{voiceError}</p>}

              {voiceLanguage && (
                <div className="voice-result">
                  <p><strong>Detected language:</strong> {voiceLanguage}</p>

                  <label>
                    Original speech
                    <textarea
                      value={originalTranscript}
                      readOnly
                      rows={3}
                    />
                  </label>

                  <label>
                    English translation — review or edit before sending
                    <textarea
                      value={englishTranscript}
                      onChange={(event) => setEnglishTranscript(event.target.value)}
                      rows={3}
                      maxLength={5000}
                      placeholder="English translation will appear here..."
                    />
                  </label>

                  <button
                    type="button"
                    className="button button-primary"
                    onClick={sendVoiceMessage}
                    disabled={!englishTranscript.trim() || chatLoading}
                  >
                    <Send size={16} /> Confirm translation and ask AI
                  </button>
                </div>
              )}
            </div>

            <form className="chat-form" onSubmit={sendChatMessage}>
              <textarea
                value={chatInput}
                onChange={(event) => setChatInput(event.target.value)}
                placeholder="Or type your question here..."
                aria-label="Your message"
                maxLength={5000}
                rows={3}
                disabled={chatLoading || recording || transcribing}
                required
              />

              <button
                type="submit"
                className="button button-primary"
                disabled={chatLoading || !chatInput.trim() || recording || transcribing}
              >
                {chatLoading ? "Sending…" : "Send message"}
              </button>
            </form>

            <p className="tiny muted">
              AI answers can be incorrect. Live prices and payment offers must be verified separately.
              Avoid sharing passwords, API keys, or sensitive financial details.
            </p>
          </section>
        </div>}
      </>}

      <footer className="footer">
  <span>SpendWise AI</span>
  <span>Built for smarter everyday money habits</span>
</footer>
    </main>
    </div>
  </TranslateTree>
  );
}

function TransactionList({ transactions, onDelete }) {
  if (!transactions.length) {
    return <div className="empty-state">
      No transactions yet. Add your first transaction to get started.
    </div>;
  }

  return <div className="table-wrap">
    <table className="transactions-table">
      <thead>
        <tr>
          <th>Transaction</th>
          <th>Category</th>
          <th>Date</th>
          <th>Amount</th>
          <th />
        </tr>
      </thead>

      <tbody>
        {transactions.map((tx) => (
          <tr key={tx.id}>
            <td>
              <div className="transaction-name">
                <span className={`transaction-icon ${tx.type}`}>
                  {tx.type === "income"
                    ? <ArrowDownLeft size={16} />
                    : <ArrowUpRight size={16} />}
                </span>

                <div>
                  <strong>{tx.title}</strong>
                  <small>{tx.type === "income" ? "Income" : "Expense"}</small>
                </div>
              </div>
            </td>

            <td><span className="category-pill">{tx.category}</span></td>
            <td className="muted">{tx.date}</td>

            <td className={tx.type === "income" ? "amount-income" : "amount-expense"}>
              {tx.type === "income" ? "+" : "−"}{money(tx.amount)}
            </td>

            <td>
              <button
                className="delete-button"
                title="Delete transaction"
                onClick={() => onDelete(tx.id)}
              >
                <Trash2 size={16} />
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>;
}

