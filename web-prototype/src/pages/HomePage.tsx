import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { onlineTrial } from '../deployment'
import type { StudyHistory, StudyTurn } from '../api/study'
import { StudyTurnCard } from './StudyConversation'

export type SelectedFile = { id: string; name: string; file: File }
type Props = {
  files: SelectedFile[]; requirement: string; libraryTitle: string; feedback: string
  studyEnabled: boolean; turns: StudyTurn[]; contextTurn?: StudyTurn
  missingTasks: ReadonlySet<string>; onMissingTask: (id: string) => void
  submitting: boolean; uploadPercent: number | null; uploadDetail: string; revision: number
  history: StudyHistory; onSwitchThread: (id: string | null) => void
  onOpenTask: (id: string, practice?: boolean) => void
  onRetry: (id: string) => Promise<void>; onSaved: () => Promise<void>
  onFiles: (files: File[]) => void; onRemove: (id: string) => void
  onRequirement: (value: string) => void; onTarget: () => void
  onGenerate: () => void; onRecent: () => void
}

export function HomePage(props: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const bottom = useRef<HTMLDivElement>(null)
  const historyToggle = useRef<HTMLButtonElement>(null)
  const historyClose = useRef<HTMLButtonElement>(null)
  const [historyOpen, setHistoryOpen] = useState(() => window.matchMedia('(min-width: 900px)').matches)
  const latest = props.turns.at(-1)
  const hasThread = props.studyEnabled && !!latest
  const context = props.files.length ? undefined : props.contextTurn
  useEffect(() => {
    if (hasThread) bottom.current?.scrollIntoView({ block: 'nearest' })
  }, [hasThread, latest?.id])
  useEffect(() => {
    if (historyOpen && document.activeElement === historyToggle.current) historyClose.current?.focus()
  }, [historyOpen])

  function suggest(text: string) {
    if (props.requirement.trim() || props.submitting) return
    props.onRequirement(text)
    input.current?.focus()
  }

  function chooseThread(id: string | null) {
    props.onSwitchThread(id)
    if (!window.matchMedia('(min-width: 900px)').matches) {
      setHistoryOpen(false)
      historyToggle.current?.focus()
    }
  }

  return <div className={`study-workspace${historyOpen ? ' study-workspace--expanded' : ''}`}
    onKeyDown={event => {
      if (event.key === 'Escape' && historyOpen) {
        setHistoryOpen(false)
        historyToggle.current?.focus()
      }
    }}>
    {historyOpen && <>
      <button type="button" className="study-history-backdrop" aria-label="关闭对话记录" tabIndex={-1}
        onClick={() => { setHistoryOpen(false); historyToggle.current?.focus() }}/>
      <aside className="study-history" id="study-history" aria-label="历史对话">
        <div className="study-history-heading">
          <strong>对话记录</strong>
          <button ref={historyClose} type="button" className="study-history-icon" aria-label="收起对话记录"
            onClick={() => { setHistoryOpen(false); historyToggle.current?.focus() }}><Icon name="close" size={18}/></button>
        </div>
        <button type="button" className="study-history-new" disabled={props.submitting}
          onClick={() => chooseThread(null)}><Icon name="plus" size={17}/>新对话</button>
        {props.history.threads.length ? <ul>
          {props.history.threads.map(thread => <li key={thread.id}>
            <button type="button" aria-current={thread.id === props.history.activeId ? 'true' : undefined}
              disabled={props.submitting} onClick={() => chooseThread(thread.id)}>
              <span>{thread.turns[0].requirement}</span>
              <small>{thread.turns.at(-1)?.libraryName}</small>
            </button>
          </li>)}
        </ul> : <p>发送学习要求后，对话会保存在这里。</p>}
      </aside>
    </>}
    <div className={`home-page page-enter${hasThread ? ' study-home' : ''}`}>
      <header className="study-thread-header">
        <div>
          <div className="study-thread-navigation">
            <button ref={historyToggle} type="button" className="study-history-icon"
              aria-label="对话记录" aria-expanded={historyOpen} aria-controls={historyOpen ? 'study-history' : undefined}
              title="对话记录" onClick={() => setHistoryOpen(open => !open)}><Icon name="sidebar" size={19}/></button>
            <a className="back-link" href="#home"><Icon name="back" size={17}/>首页</a>
          </div>
          <h1>学习对话</h1>
          {hasThread && <small>{latest.libraryName}</small>}
        </div>
        <button className="archive-link" onClick={props.onRecent}><Icon name="clock" size={16}/>最近出题</button>
      </header>
      {hasThread ? <section className="study-thread" aria-label="对话记录">
          {props.turns.map(turn => <StudyTurnCard key={turn.id} turn={turn} revision={props.revision}
            onOpen={props.onOpenTask} onSaved={props.onSaved} onRetry={turn.id === latest.id ? props.onRetry : undefined}
            missing={props.missingTasks.has(turn.id)} onMissing={props.onMissingTask}
            onReattach={props.submitting ? undefined : () => {
              if (!props.requirement.trim()) props.onRequirement(turn.requirement)
              fileInput.current?.click()
            }}
            onPrompt={turn.id === context?.id && !props.requirement.trim() ? suggest : undefined}/>)}
      </section> : <p className="study-intro">添加学习资料，再告诉知学伴你想怎么学。</p>}
      <div className="study-composer-area">
        {context && <p className="study-context study-composer-context" id="study-composer-context">
          <Icon name="file" size={14}/> <span title={context.sources.join('、')}>沿用 {context.sources.join('、')}</span>
        </p>}
        <form className="composer study-composer" aria-label={props.studyEnabled ? '发送学习要求' : '出题'} onSubmit={event => { event.preventDefault(); props.onGenerate() }}>
          <div className="composer-input">
            <label className="sr-only" htmlFor="generation-requirement">{props.studyEnabled ? '你想怎么学？' : '出题要求'}</label>
            <textarea ref={input} id="generation-requirement" value={props.requirement} maxLength={600} disabled={props.submitting}
              aria-describedby={context ? 'study-composer-context' : undefined}
              enterKeyHint={props.studyEnabled ? 'send' : 'enter'}
              placeholder={context ? '继续追问…' : props.studyEnabled ? '你想怎么学？' : '输入出题要求'}
              onKeyDown={event => {
                if (!props.studyEnabled || event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
                event.preventDefault()
                if (!props.submitting) event.currentTarget.form?.requestSubmit()
              }}
              onChange={event => props.onRequirement(event.target.value)}/>
          </div>
          {props.files.length > 0 && <ul className="attached-files" aria-label="已选择的本机文件">{props.files.map(file => <li key={file.id}>
            <span className="attachment-icon"><Icon name="file" size={17}/></span>
            <strong className="attachment-name" title={file.name}>{file.name}</strong>
            <button type="button" disabled={props.submitting} aria-label={`移除 ${file.name}`} onClick={() => props.onRemove(file.id)}><Icon name="close" size={16}/></button>
          </li>)}</ul>}
          <div className="composer-tools">
            <button type="button" disabled={props.submitting} className="add-file-button" aria-label="添加学习资料" title="添加学习资料" onClick={() => fileInput.current?.click()}>
              <Icon name="plus" size={18}/>
            </button>
            <input ref={fileInput} type="file" hidden multiple accept=".docx,.pdf,.png,.jpg,.jpeg,.webp,.bmp,.txt" aria-label="选择知识文件" onChange={event => { props.onFiles(Array.from(event.target.files ?? [])); event.target.value = '' }}/>
            <button type="button" disabled={props.submitting} className="archive-target" aria-label={`归档知识库：${props.libraryTitle}`} title={`归档知识库：${props.libraryTitle}`} onClick={props.onTarget}>
              <Icon name="folder" size={17}/>
              <span className="archive-target-copy"><small>归档到</small><strong>{props.libraryTitle}</strong></span>
              <Icon name="chevron" size={13}/>
            </button>
            <button className="send-button" type="submit" aria-label={props.studyEnabled ? '发送学习要求' : '开始生成题目'}
              title={props.studyEnabled ? '发送学习要求' : '开始生成题目'} disabled={props.submitting || (!props.files.length && !props.requirement.trim())}>
              <Icon name="send" size={18}/>
            </button>
          </div>
          {props.submitting && <p className="study-context" role="status">{props.uploadDetail || '正在提交学习任务…'}{props.uploadPercent !== null ? ` · ${props.uploadPercent}%` : ''}</p>}
          {props.feedback && <p className="generation-error" role="alert">{props.feedback}</p>}
        </form>
      </div>
      {!hasThread && <p className="composer-hint">支持 Word、PDF、图片和 TXT{onlineTrial && <><br/>资料保存在试用服务器，请勿上传敏感文件。</>}</p>}
      <div ref={bottom}/>
    </div>
  </div>
}
