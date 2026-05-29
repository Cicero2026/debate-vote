import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BarChart3, CheckCircle2, ClipboardList, GraduationCap, Monitor, Smartphone, Vote } from 'lucide-react';
import {
  db,
  hasFirebaseConfig,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  onSnapshot,
  serverTimestamp,
  query,
  where,
} from './firebase.js';
import './styles.css';

const DEFAULT_DEBATE = {
  code: '2026',
  topic: '我國是否應開放代理孕母合法化？',
  affirmativeName: '正方：應開放合法化',
  negativeName: '反方：不應開放合法化',
  isOpen: true,
  questionPrompts: {
    prePosition: '在聽辯論之前，你目前比較支持哪一方？',
    performance: '聽完辯論後，你認為哪一方辯論表現比較好？',
    shift: '聽完辯論後，你的立場是否改變？',
  },
};

const DEFAULT_QUESTIONS = [
  {
    id: 'prePosition',
    label: '辯論前立場',
    prompt: '在聽辯論之前，你目前比較支持哪一方？',
    options: [
      ['pro', '支持正方'],
      ['con', '支持反方'],
      ['undecided', '還不確定'],
      ['both', '兩邊都有道理'],
    ],
  },
  {
    id: 'performance',
    label: '辯論後表現',
    prompt: '聽完辯論後，你認為哪一方辯論表現比較好？',
    options: [
      ['proBetter', '正方表現較好'],
      ['conBetter', '反方表現較好'],
    ],
  },
  {
    id: 'shift',
    label: '立場是否改變',
    prompt: '聽完辯論後，你的立場是否改變？',
    options: [
      ['noChange', '沒有改變'],
      ['proToCon', '從支持正方轉向反方'],
      ['conToPro', '從支持反方轉向正方'],
      ['undecidedToPro', '原本不確定，現在比較支持正方'],
      ['undecidedToCon', '原本不確定，現在比較支持反方'],
      ['stillUndecided', '仍然不確定'],
    ],
  },
];

function normalizeDebate(debate) {
  if (!debate) return null;
  return {
    ...DEFAULT_DEBATE,
    ...debate,
    questionPrompts: {
      ...DEFAULT_DEBATE.questionPrompts,
      ...(debate.questionPrompts || {}),
    },
  };
}

function getQuestions(debate) {
  const prompts = debate?.questionPrompts || DEFAULT_DEBATE.questionPrompts;
  return DEFAULT_QUESTIONS.map((q) => ({
    ...q,
    prompt: prompts[q.id] || q.prompt,
  }));
}

function getLocalDebate(code = '2026') {
  const saved = localStorage.getItem(`debate:${code}`);
  if (saved) return normalizeDebate(JSON.parse(saved));
  localStorage.setItem(`debate:${DEFAULT_DEBATE.code}`, JSON.stringify(DEFAULT_DEBATE));
  return normalizeDebate(DEFAULT_DEBATE);
}

function setLocalDebate(debate) {
  localStorage.setItem(`debate:${debate.code}`, JSON.stringify(debate));
  window.dispatchEvent(new Event('localDebateChanged'));
}

function getLocalVotes(code) {
  return JSON.parse(localStorage.getItem(`votes:${code}`) || '[]');
}

function addLocalVote(code, vote) {
  const votes = getLocalVotes(code);
  votes.push({ ...vote, createdAt: new Date().toISOString() });
  localStorage.setItem(`votes:${code}`, JSON.stringify(votes));
  window.dispatchEvent(new Event('localVotesChanged'));
}

function useDebate(code) {
  const [debate, setDebate] = useState(null);
  useEffect(() => {
    if (!code) return;
    if (!hasFirebaseConfig) {
      const load = () => setDebate(getLocalDebate(code));
      load();
      window.addEventListener('localDebateChanged', load);
      return () => window.removeEventListener('localDebateChanged', load);
    }
    const ref = doc(db, 'debates', code);
    return onSnapshot(ref, (snap) => setDebate(snap.exists() ? normalizeDebate(snap.data()) : null));
  }, [code]);
  return debate;
}

function useVotes(code) {
  const [votes, setVotes] = useState([]);
  useEffect(() => {
    if (!code) return;
    if (!hasFirebaseConfig) {
      const load = () => setVotes(getLocalVotes(code));
      load();
      window.addEventListener('localVotesChanged', load);
      return () => window.removeEventListener('localVotesChanged', load);
    }
    const q = query(collection(db, 'votes'), where('debateCode', '==', code));
    return onSnapshot(q, (snap) => setVotes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [code]);
  return votes;
}

function countBy(votes, questionId) {
  const counts = {};
  votes.forEach((vote) => {
    const value = vote[questionId];
    if (value) counts[value] = (counts[value] || 0) + 1;
  });
  return counts;
}

function optionLabel(questionId, value, debate) {
  const question = getQuestions(debate).find((q) => q.id === questionId);
  return question?.options.find(([id]) => id === value)?.[1] || value;
}

function StatusPill({ open }) {
  return <span className={`statusPill ${open ? 'open' : 'closed'}`}>{open ? '投票開放中' : '尚未開放'}</span>;
}

function Shell({ children, active }) {
  const roleText = active === 'student' ? '學生端' : active === 'teacher' ? '老師端' : '管理端';
  return (
    <div className="app">
      <header className="hero">
        <div className="heroTop">
          <div className="brand"><Vote size={28} /> DebateVote</div>
          <div className="heroRole">目前頁面：{roleText}</div>
        </div>
        <h1>辯論即時投票器</h1>
        <p>區分「我支持誰」與「誰辯得比較好」，讓辯論不只是一場活動，也成為可觀察、可討論、可回顧的學習資料。</p>
        <div className="heroMeta">
          <span>即時投票</span>
          <span>課堂互動</span>
          <span>立場分析</span>
        </div>
        {!hasFirebaseConfig && <div className="demoBadge">Demo mode：目前資料存在本機瀏覽器。填入 Firebase 後可多人即時使用。</div>}
      </header>
      <nav className="tabs">
        <a className={active === 'student' ? 'active' : ''} href="#student"><Smartphone size={18} />學生端</a>
        <a className={active === 'teacher' ? 'active' : ''} href="#teacher"><Monitor size={18} />老師端</a>
        <a className={active === 'admin' ? 'active' : ''} href="#admin"><ClipboardList size={18} />管理端</a>
      </nav>
      <main>{children}</main>
    </div>
  );
}

function StudentPage() {
  const [code, setCode] = useState('2026');
  const debate = useDebate(code);
  const [studentName, setStudentName] = useState('');
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const questions = getQuestions(debate);
  const answeredCount = questions.filter((q) => answers[q.id]).length;
  const canSubmit = questions.every((q) => answers[q.id]);

  async function submitVote() {
    if (!canSubmit || !debate?.isOpen) return;
    const vote = {
      debateCode: code,
      studentName: studentName.trim() || '匿名',
      ...answers,
      createdAt: hasFirebaseConfig ? serverTimestamp() : new Date().toISOString(),
    };
    if (hasFirebaseConfig) await addDoc(collection(db, 'votes'), vote);
    else addLocalVote(code, vote);
    setSubmitted(true);
  }

  return (
    <Shell active="student">
      <section className="card narrow">
        <div className="sectionHeader">
          <h2><GraduationCap /> 學生投票</h2>
          <div className="miniBadge">已完成 {answeredCount} / {questions.length} 題</div>
        </div>

        <div className="fieldGrid twoCols">
          <div>
            <label>辯論代碼</label>
            <input value={code} onChange={(e) => setCode(e.target.value.trim())} placeholder="例如：2026" />
          </div>
          <div>
            <label>姓名或組別（可留空匿名）</label>
            <input value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="例如：A組 王小明" />
          </div>
        </div>

        {debate ? (
          <>
            <div className="topicBox topicLayout">
              <div>
                <div className="muted">本場辯題</div>
                <strong className="topicTitle">{debate.topic}</strong>
                <p>{debate.affirmativeName} ／ {debate.negativeName}</p>
              </div>
              <div className="topicAside">
                <div className="miniStat">
                  <span>代碼</span>
                  <b>{debate.code}</b>
                </div>
                <StatusPill open={debate.isOpen} />
              </div>
            </div>
            {!debate.isOpen && <div className="warning">老師尚未開放投票。</div>}
            {submitted && <div className="successBanner"><CheckCircle2 size={18} /> 投票已送出，謝謝你的參與。</div>}
            {questions.map((q, index) => (
              <div className="question" key={q.id}>
                <div className="questionHead">
                  <div className="questionNumber">Q{index + 1}</div>
                  <div>
                    <h3>{q.label}</h3>
                    <p>{q.prompt}</p>
                  </div>
                </div>
                <div className="choices">
                  {q.options.map(([value, label]) => (
                    <button
                      key={value}
                      className={answers[q.id] === value ? 'selected' : ''}
                      onClick={() => setAnswers({ ...answers, [q.id]: value })}
                    >{label}</button>
                  ))}
                </div>
              </div>
            ))}
            <button className="primary" disabled={!canSubmit || !debate.isOpen || submitted} onClick={submitVote}>
              {submitted ? '已送出，謝謝！' : '送出投票'}
            </button>
          </>
        ) : <div className="warning">找不到這個辯論代碼。</div>}
      </section>
    </Shell>
  );
}

function ResultBlock({ title, question, votes }) {
  const counts = countBy(votes, question.id);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return (
    <section className="resultCard">
      <h3>{title}</h3>
      <div className="total">總票數：{total}</div>
      {question.options.map(([value, label]) => {
        const count = counts[value] || 0;
        const pct = total ? Math.round((count / total) * 100) : 0;
        return (
          <div className="barRow" key={value}>
            <div className="barLabel"><span>{label}</span><b>{count}票 · {pct}%</b></div>
            <div className="barTrack"><div className="barFill" style={{ width: `${pct}%` }} /></div>
          </div>
        );
      })}
    </section>
  );
}

function TeacherPage() {
  const [code, setCode] = useState('2026');
  const debate = useDebate(code);
  const votes = useVotes(code);
  const questions = getQuestions(debate);

  const insight = useMemo(() => {
    const cross = {};
    votes.forEach((v) => {
      const key = `${optionLabel('prePosition', v.prePosition, debate)} → ${optionLabel('performance', v.performance, debate)}`;
      cross[key] = (cross[key] || 0) + 1;
    });
    return Object.entries(cross).sort((a, b) => b[1] - a[1]);
  }, [votes, debate]);

  return (
    <Shell active="teacher">
      <section className="card">
        <div className="sectionHeader">
          <h2><BarChart3 /> 老師即時結果</h2>
          {debate && <StatusPill open={debate.isOpen} />}
        </div>
        <label>辯論代碼</label>
        <input value={code} onChange={(e) => setCode(e.target.value.trim())} />
        {debate ? (
          <>
            <div className="topicBox topicLayout">
              <div>
                <strong className="topicTitle">{debate.topic}</strong>
                <p>{debate.affirmativeName} ／ {debate.negativeName}</p>
              </div>
              <div className="topicAside">
                <div className="miniStat">
                  <span>代碼</span>
                  <b>{debate.code}</b>
                </div>
              </div>
            </div>
            <div className="statsGrid">
              <div className="statCard">
                <span>目前票數</span>
                <strong>{votes.length}</strong>
              </div>
              <div className="statCard">
                <span>題目數</span>
                <strong>{questions.length}</strong>
              </div>
              <div className="statCard">
                <span>交叉觀察組合</span>
                <strong>{insight.length}</strong>
              </div>
            </div>
          </>
        ) : <div className="warning">找不到這個辯論代碼。</div>}
      </section>
      {debate && <div className="grid">
        <ResultBlock title="一、辯論前立場分布" question={questions[0]} votes={votes} />
        <ResultBlock title="二、辯論後表現評價" question={questions[1]} votes={votes} />
        <ResultBlock title="三、立場是否改變" question={questions[2]} votes={votes} />
      </div>}
      {debate && <section className="card">
        <h2>立場 × 表現交叉觀察</h2>
        <p className="muted">這裡可以看出學生是否能區分「自己的立場」與「辯論品質」。</p>
        <div className="table">
          {insight.length === 0 ? <div className="empty">尚無資料</div> : insight.map(([label, count]) => (
            <div className="tableRow" key={label}><span>{label}</span><b>{count}人</b></div>
          ))}
        </div>
      </section>}
    </Shell>
  );
}

function AdminPage() {
  const [form, setForm] = useState(normalizeDebate(getLocalDebate('2026')));
  const [saved, setSaved] = useState(false);
  const [loadedMessage, setLoadedMessage] = useState('');

  async function loadDebateByCode(codeToLoad = form.code) {
    const cleanCode = (codeToLoad || '2026').trim();
    let loaded = null;
    if (hasFirebaseConfig) {
      const snap = await getDoc(doc(db, 'debates', cleanCode));
      loaded = snap.exists() ? normalizeDebate(snap.data()) : normalizeDebate({ ...DEFAULT_DEBATE, code: cleanCode });
    } else {
      loaded = getLocalDebate(cleanCode) || normalizeDebate({ ...DEFAULT_DEBATE, code: cleanCode });
    }
    setForm(loaded);
    setLoadedMessage(`已載入代碼 ${cleanCode} 的資料`);
    setTimeout(() => setLoadedMessage(''), 1800);
  }

  function updateQuestionPrompt(questionId, value) {
    setForm({
      ...form,
      questionPrompts: {
        ...(form.questionPrompts || {}),
        [questionId]: value,
      },
    });
  }

  async function saveDebate() {
    const debate = normalizeDebate({ ...form, code: form.code.trim(), updatedAt: hasFirebaseConfig ? serverTimestamp() : new Date().toISOString() });
    if (hasFirebaseConfig) await setDoc(doc(db, 'debates', debate.code), debate);
    else setLocalDebate(debate);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  return (
    <Shell active="admin">
      <section className="card narrow">
        <div className="sectionHeader">
          <h2><ClipboardList /> 建立／修改辯論</h2>
          <div className="miniBadge">可修改題目文字</div>
        </div>
        <label>辯論代碼</label>
        <div className="inlineControls">
          <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          <button className="secondary" onClick={() => loadDebateByCode()}>載入</button>
        </div>
        {loadedMessage && <div className="successText">{loadedMessage}</div>}
        {!hasFirebaseConfig && <div className="hintBox">Demo mode 只會儲存在目前這台電腦、這個瀏覽器。若用另一台手機測試，不會同步；要多人即時同步，必須填入 Firebase 設定。</div>}

        <div className="sectionTitle">基本設定</div>
        <div className="fieldGrid twoCols">
          <div className="fullSpan">
            <label>辯題</label>
            <textarea value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
          </div>
          <div>
            <label>正方名稱</label>
            <input value={form.affirmativeName} onChange={(e) => setForm({ ...form, affirmativeName: e.target.value })} />
          </div>
          <div>
            <label>反方名稱</label>
            <input value={form.negativeName} onChange={(e) => setForm({ ...form, negativeName: e.target.value })} />
          </div>
        </div>

        <div className="sectionTitle">投票題目文字</div>
        <label>第 1 題：辯論前立場</label>
        <textarea
          value={form.questionPrompts?.prePosition || ''}
          onChange={(e) => updateQuestionPrompt('prePosition', e.target.value)}
        />
        <label>第 2 題：辯論後表現</label>
        <textarea
          value={form.questionPrompts?.performance || ''}
          onChange={(e) => updateQuestionPrompt('performance', e.target.value)}
        />
        <div className="hintBox">第 2 題目前固定只有兩個選項：正方表現較好／反方表現較好。</div>
        <label>第 3 題：立場是否改變</label>
        <textarea
          value={form.questionPrompts?.shift || ''}
          onChange={(e) => updateQuestionPrompt('shift', e.target.value)}
        />

        <label className="switch"><input type="checkbox" checked={form.isOpen} onChange={(e) => setForm({ ...form, isOpen: e.target.checked })} /> 開放學生投票</label>
        <button className="primary" onClick={saveDebate}>{saved ? '已儲存！' : '儲存辯論'}</button>
      </section>
    </Shell>
  );
}

function App() {
  const [hash, setHash] = useState(window.location.hash || '#student');
  useEffect(() => {
    const handler = () => setHash(window.location.hash || '#student');
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);
  if (hash === '#teacher') return <TeacherPage />;
  if (hash === '#admin') return <AdminPage />;
  return <StudentPage />;
}

createRoot(document.getElementById('root')).render(<App />);
