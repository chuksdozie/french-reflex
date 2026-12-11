import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Layers3, Mic2, RotateCcw, Shuffle, Sparkles, Volume2, X } from 'lucide-react'
import { db, isDue, recordReview } from '../lib/db'
import { modeLabels, shuffle } from '../lib/utils'
import { useSessionDraft } from '../store'
import type { Flashcard, PracticeMode, RatingValue } from '../types'
import { PageHeader, SpeakButton } from '../components/UI'
import { setActivePracticePersistor } from '../lib/sessionPersistence'

export function Practice() {
  const resumeId=new URLSearchParams(window.location.search).get('resume')
  const resume=useLiveQuery(async()=>{if(!resumeId)return null;const saved=await db.sessions.get(resumeId);if(!saved||saved.completedAt||!saved.cardIds)return null;const found=await db.flashcards.bulkGet(saved.cardIds);return {cards:found.filter((card):card is Flashcard=>Boolean(card)),index:saved.currentIndex??0,id:saved.id,mode:saved.mode}},[resumeId])
  const [session,setSession]=useState<{cards:Flashcard[];index:number;id?:string;mode?:PracticeMode}|null>(null)
  const exit=()=>{window.history.replaceState(null,'','/practice');setSession(null)}
  const active=session??resume
  return active ? <Session initialCards={active.cards} startIndex={active.index} existingId={active.id} sessionMode={active.mode} onExit={exit}/> : <PracticeSetup onStart={(cards)=>setSession({cards,index:0})}/>
}

function PracticeSetup({onStart}:{onStart:(cards:Flashcard[])=>void}) {
  const allCards=useLiveQuery(()=>db.flashcards.toArray(),[])??[]; const states=useLiveQuery(()=>db.reviewStates.toArray(),[])??[]; const settings=useLiveQuery(()=>db.settings.get('settings'))
  const draft=useSessionDraft(); const map=new Map(states.map((s)=>[s.cardId,s])); const categories=[...new Set(allCards.map((c)=>c.category))]
  useEffect(()=>{if(settings)draft.setDraft({mode:settings.defaultMode,size:settings.sessionSize})},[settings]) // eslint-disable-line react-hooks/exhaustive-deps
  const eligible=useMemo(()=>allCards.filter((c)=>(draft.category==='All categories'||c.category===draft.category)&&(!draft.dueOnly||isDue(map.get(c.id)))&&(!draft.difficultOnly||map.get(c.id)?.difficult)&&modeCompatible(c,draft.mode)),[allCards,draft.category,draft.dueOnly,draft.difficultOnly,draft.mode,states]) // eslint-disable-line react-hooks/exhaustive-deps
  function start(){let selected=draft.shuffled?shuffle(eligible):eligible; if(draft.size>0)selected=selected.slice(0,draft.size);onStart(selected)}
  return <section className="page"><PageHeader eyebrow="Active recall" title="Choose your practice" description="Pick a mode, tune your session, and let repetition do the rest."/>
    <div className="mode-grid">{(Object.keys(modeLabels) as PracticeMode[]).map((mode)=><button className={`mode-card ${draft.mode===mode?'selected':''}`} key={mode} onClick={()=>draft.setDraft({mode})}><span className="mode-check">{draft.mode===mode&&<Check/>}</span><span className="mode-icon">{modeIcon(mode)}</span><strong>{modeLabels[mode]}</strong><small>{modeDescription(mode)}</small></button>)}</div>
    <div className="panel session-builder"><div className="panel-heading"><div><span className="section-kicker">Session details</span><h2>Make it yours</h2></div><span className="eligible-count">{eligible.length} eligible cards</span></div>
      <div className="settings-grid"><label>Category<select value={draft.category} onChange={(e)=>draft.setDraft({category:e.target.value})}><option>All categories</option>{categories.map((c)=><option key={c}>{c}</option>)}</select></label><label>Session size<select value={draft.size} onChange={(e)=>draft.setDraft({size:Number(e.target.value)})}>{[10,20,30,50].map((n)=><option key={n} value={n}>{n} cards</option>)}<option value="0">All cards</option></select></label><label>Card order<select value={draft.shuffled?'random':'sequential'} onChange={(e)=>draft.setDraft({shuffled:e.target.value==='random'})}><option value="random">Random</option><option value="sequential">Sequential</option></select></label></div>
      <div className="toggle-row"><Toggle checked={draft.dueOnly} onChange={(dueOnly)=>draft.setDraft({dueOnly,difficultOnly:dueOnly?false:draft.difficultOnly})} label="Due cards only"/><Toggle checked={draft.difficultOnly} onChange={(difficultOnly)=>draft.setDraft({difficultOnly,dueOnly:difficultOnly?false:draft.dueOnly})} label="Difficult cards only"/><Toggle checked={draft.scheduled} onChange={(scheduled)=>draft.setDraft({scheduled})} label="Update review schedule"/></div>
      <button className="primary-button start-button" disabled={!eligible.length} onClick={start}><Sparkles/> Start session <span>{draft.size?Math.min(draft.size,eligible.length):eligible.length} cards</span></button>{!eligible.length&&<p className="form-note">No cards match these settings. Try another category or mode.</p>}
    </div>
  </section>
}

function Toggle({checked,onChange,label}:{checked:boolean;onChange:(value:boolean)=>void;label:string}){return <label className="toggle"><button type="button" role="switch" aria-checked={checked} className={checked?'on':''} onClick={()=>onChange(!checked)}><span/></button>{label}</label>}

function Session({initialCards,onExit,startIndex=0,existingId,sessionMode}:{initialCards:Flashcard[];onExit:()=>void;startIndex?:number;existingId?:string;sessionMode?:PracticeMode}) {
  const draft=useSessionDraft(); const mode=sessionMode??draft.mode; const [cards,setCards]=useState(initialCards); const [index,setIndex]=useState(startIndex); const [revealed,setRevealed]=useState(false); const [answer,setAnswer]=useState(''); const [rated,setRated]=useState<Record<string,RatingValue>>({}); const [completed,setCompleted]=useState(false); const [startedAt]=useState(new Date().toISOString()); const [sessionId]=useState(existingId??crypto.randomUUID())
  useEffect(()=>{if(!existingId)db.sessions.put({id:sessionId,startedAt,mode,total:initialCards.length,reviewed:0,correct:0,cardIds:initialCards.map((item)=>item.id),currentIndex:0})},[mode,existingId,initialCards,sessionId,startedAt])
  const card=cards[index]; const correct=Object.values(rated).filter((r)=>r>=3).length
  const sessionSnapshot=useRef({cards,index,reviewed:Object.keys(rated).length,correct,mode})
  useEffect(()=>{sessionSnapshot.current={cards,index,reviewed:Object.keys(rated).length,correct,mode}},[cards,index,rated,correct,mode])
  useEffect(()=>{
    if(completed){setActivePracticePersistor();return}
    setActivePracticePersistor(async()=>{const snapshot=sessionSnapshot.current;const existing=await db.sessions.get(sessionId);await db.sessions.put({id:sessionId,startedAt,mode:snapshot.mode,total:snapshot.cards.length,reviewed:snapshot.reviewed,correct:snapshot.correct,...existing,cardIds:snapshot.cards.map((item)=>item.id),currentIndex:snapshot.index})})
    return()=>setActivePracticePersistor()
  },[completed,sessionId,startedAt])
  const next=useCallback(()=>{if(index>=cards.length-1){setCompleted(true);db.sessions.update(sessionId,{completedAt:new Date().toISOString(),reviewed:Object.keys(rated).length,correct,currentIndex:index})}else{setIndex((i)=>i+1);setRevealed(false);setAnswer('')}},[index,cards.length,sessionId,rated,correct])
  const rate=useCallback(async(rating:RatingValue)=>{await recordReview(card,rating,mode,draft.scheduled);const nextRated={...rated,[card.id]:rating};const nextCorrect=Object.values(nextRated).filter((r)=>r>=3).length;setRated(nextRated);await db.sessions.update(sessionId,{reviewed:Object.keys(nextRated).length,correct:nextCorrect,currentIndex:Math.min(index+1,cards.length-1),...(index>=cards.length-1?{completedAt:new Date().toISOString()}:{})});if(index>=cards.length-1)setTimeout(()=>setCompleted(true),180);else setTimeout(next,180)},[card,mode,draft.scheduled,next,rated,sessionId,index,cards.length])
  useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;if(e.code==='Space'){e.preventDefault();setRevealed(true)}if(e.key==='ArrowLeft')setIndex((i)=>Math.max(0,i-1));if(e.key==='ArrowRight'&&revealed)next();if(revealed&&['1','2','3','4'].includes(e.key))rate(Number(e.key) as RatingValue)};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler)},[revealed,next,rate])
  if(completed)return <SessionSummary total={cards.length} reviewed={Object.keys(rated).length} correct={correct} again={()=>{setIndex(0);setRated({});setCompleted(false);setRevealed(false)}} exit={onExit}/>
  return <section className="practice-screen"><header className="practice-header"><button className="icon-button" onClick={onExit} aria-label="Exit session"><X/></button><div className="session-progress"><span><strong>{index+1}</strong> / {cards.length}</span><div className="progress-track"><span style={{width:`${(index+1)/cards.length*100}%`}}/></div></div><button className="icon-button" onClick={()=>{setCards(shuffle(cards));setIndex(0);setRevealed(false)}} aria-label="Shuffle cards"><Shuffle/></button></header>
    <main className="practice-main"><div className="practice-context"><span>{modeLabels[mode]}</span><b>{card.category}</b>{!draft.scheduled&&<em>Free practice</em>}</div><div className={`flashcard ${revealed?'is-revealed':''}`}><Prompt card={card} mode={mode} answer={answer} setAnswer={setAnswer}/>{revealed&&<Answer card={card} mode={mode}/>}</div>
      {!revealed?<button className="reveal-button" onClick={()=>setRevealed(true)}>Reveal answer <kbd>Space</kbd></button>:<div className="rating-area"><p>How well did you know it?</p><div className="rating-buttons"><button onClick={()=>rate(1)}><kbd>1</kbd><strong>Again</strong><small>&lt; 1 min</small></button><button onClick={()=>rate(2)}><kbd>2</kbd><strong>Hard</strong><small>Needs work</small></button><button onClick={()=>rate(3)}><kbd>3</kbd><strong>Good</strong><small>Recalled</small></button><button onClick={()=>rate(4)}><kbd>4</kbd><strong>Easy</strong><small>Automatic</small></button></div></div>}
    </main><footer className="practice-footer"><button disabled={index===0} onClick={()=>{setIndex((i)=>i-1);setRevealed(false)}}><ChevronLeft/> Previous</button><button disabled={!revealed} onClick={next}>Next <ChevronRight/></button></footer>
  </section>
}

function Prompt({card,mode,answer,setAnswer}:{card:Flashcard;mode:PracticeMode;answer:string;setAnswer:(v:string)=>void}){
  if(mode==='english-french')return <div className="card-prompt"><span>Translate into French</span><h2>{card.meaning}</h2><p>Recall the complete construction.</p></div>
  if(mode==='french-english')return <div className="card-prompt"><span>What does this mean?</span><h2 lang="fr">{card.construction}</h2><SpeakButton text={card.construction}/></div>
  if(mode==='recall-structure')return <div className="card-prompt"><span>Recall every valid structure</span><h2 lang="fr">{structurePrompt(card)}</h2><p>{card.meaning} · Say the complete grammatical pattern{card.structures.length>1?'s':''} before revealing.</p></div>
  if(mode==='fill-blank')return <div className="card-prompt"><span>Complete the sentence</span><h2 lang="fr">{card.blankSentence}</h2><div className="choice-grid">{["de / d'",'à','No preposition'].map((choice)=><button className={answer===choice?'chosen':''} onClick={()=>setAnswer(choice)} key={choice}>{choice}</button>)}</div></div>
  if(mode==='spot-error')return <div className="card-prompt"><span>Find and correct the error</span><h2 className="error-sentence" lang="fr">{card.incorrectSentence}</h2><textarea value={answer} onChange={(e)=>setAnswer(e.target.value)} placeholder="Type your correction (optional)…"/></div>
  if(mode==='sentence')return <div className="card-prompt"><span>Translate the full sentence</span><h2>{card.translation}</h2><textarea value={answer} onChange={(e)=>setAnswer(e.target.value)} placeholder="Write your French sentence…"/><p>You’ll assess your answer against the model.</p></div>
  return <div className="card-prompt"><span>Speaking practice</span><Mic2 className="speaking-icon"/><h2 lang="fr">{card.construction}</h2><p>Create three original sentences aloud. This version does not assess your speech.</p></div>
}

function Answer({card,mode}:{card:Flashcard;mode:PracticeMode}){return <div className="card-answer"><span className="answer-label">Model answer</span><h2 lang="fr">{mode==='french-english'?card.meaning:mode==='spot-error'?card.correction:mode==='sentence'?card.example:mode==='fill-blank'?card.example:card.construction}</h2>{mode!=='french-english'&&<div className="audio-row"><SpeakButton text={mode==='spot-error'?(card.correction??card.example):card.example}/><SpeakButton text={mode==='spot-error'?(card.correction??card.example):card.example} slow/></div>}<div className="structures-block"><span>Grammatical structures</span><div className="structure-list">{(card.structures??[card.construction]).map((structure)=><span key={structure} lang="fr">{structure}</span>)}</div></div><div className="answer-details"><div><span>Example</span><p lang="fr">{card.example}</p><small>{card.translation}</small></div><div><span>Why it works</span><p>{card.explanation}</p>{card.alternatives?.length&&<small>Also valid: {card.alternatives.join(' · ')}</small>}</div></div></div>}

function SessionSummary({total,reviewed,correct,again,exit}:{total:number;reviewed:number;correct:number;again:()=>void;exit:()=>void}){const pct=reviewed?Math.round(correct/reviewed*100):0;return <section className="summary-screen"><div className="summary-card"><span className="summary-icon"><Check/></span><span className="section-kicker">Session complete</span><h1>Bien joué !</h1><p>You’ve put in another focused repetition. That’s how automaticity is built.</p><div className="summary-stats"><div><strong>{reviewed}</strong><span>reviewed</span></div><div><strong>{pct}%</strong><span>recalled</span></div><div><strong>{total-reviewed}</strong><span>skipped</span></div></div><div className="summary-actions"><button className="secondary-button" onClick={exit}><ArrowLeft/> Practice menu</button><button className="primary-button" onClick={again}><RotateCcw/> Repeat session</button></div></div></section>}

function modeCompatible(card:Flashcard,mode:PracticeMode){if(mode==='fill-blank')return Boolean(card.blankSentence);if(mode==='spot-error')return Boolean(card.incorrectSentence);if(mode==='recall-structure')return Boolean(card.structures?.length);return true}
function modeIcon(mode:PracticeMode){if(mode==='speaking')return <Mic2/>;if(mode==='spot-error')return <X/>;if(mode==='fill-blank')return <MoreIcon/>;if(mode==='recall-structure')return <Layers3/>;if(mode==='sentence')return <ArrowRight/>;if(mode==='french-english')return <Volume2/>;return <ArrowRight/>}
function MoreIcon(){return <span className="blank-icon">___</span>}
function modeDescription(mode:PracticeMode){return ({'english-french':'Recall the French construction','french-english':'Recognise meaning quickly','recall-structure':'Recall every supported pattern','fill-blank':'Choose the right preposition','spot-error':'Diagnose common mistakes',sentence:'Translate complete thoughts',speaking:'Create three sentences aloud'})[mode]}
function structurePrompt(card:Flashcard){const words=card.construction.trim().split(/\s+/);return ['se','il'].includes(words[0]?.toLowerCase())?words.slice(0,2).join(' '):words[0]}
