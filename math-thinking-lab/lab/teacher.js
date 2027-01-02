import { $, button, esc, select, tool } from './ui.js'
import { capacity, evidenceFor, helped } from './evidence.js'
import { worlds } from './challenges.js'
import { num, signed } from './math.js'

let chinese = false
const t = (en, zh) => chinese ? zh : en
const skillNames = {
  'Detours': '繞路與規劃', 'Reversing a group': '整組反轉', 'Repeated moves': '重複移動', 'Portals': '連續推移',
  'Short routes': '精簡路徑', 'Direction': '方向', 'Combining moves': '組合位移', 'Equal values': '等值關係',
  'Preserving equality': '保持等值', 'Parts and wholes': '整體與部分', 'Equivalent expressions': '等價變形',
  'Turning and scaling': '方向與倍數', 'Opposites and zero': '相反數與零', 'Working backwards': '逆向推理',
  'Generalising': '一般化', 'Using a new context': '新情境應用', 'Testing a claim': '驗證猜想', 'Switching models': '表徵轉換'
}
const promptsZh = {
  flip: ['如果沒有反轉門，原指令會剛好抵達星星。', '請孩子把同一組指令分別送進有門和無門的路線，指出每一跳的改變。'],
  direction: ['移動距離正確，方向相反。', '選指令前，請孩子從起點指向目標，再指向第一個落點。'],
  early: ['途中碰到星星，最後卻停在別處。', '試問最後一跳之前，機械人需要停在哪裏？'],
  key: ['到終點之前漏取了鑰匙。', '請孩子先安排拿鑰匙的路線，再從鑰匙出發想下一步。'],
  wall: ['路線碰到或越過了石頭。', '邀請孩子畫兩條終點相同的路線。哪個落點需要改變？'],
  count: ['天平已平衡，所用的砝碼數量和目標不同。', '如何拆開一塊砝碼，同時保留總重量？'],
  total: ['兩邊相等，但總量和目標不同。', '從兩邊同時取走相同重量，甚麼改變了，甚麼保持不變？'],
  left: ['左盤仍然較重。', '請孩子指出哪一邊較低，哪一邊還可以加砝碼。'],
  right: ['右盤仍然較重。', '在右邊取走和在左邊加入相同的重量，有甚麼相似的效果？'],
  'one-side': ['原本相等的兩邊，只有其中一邊改變了。', '請孩子試試逐邊調整，再試兩邊一起調整。橫桿怎樣移動？'],
  turns: ['箭頭長度符合目標，方向相反。', '怎樣只改變箭頭方向，保留原有長度？'],
  sign: ['如果把最後一項的符號反轉，所選的數字便會得到目標值。', '先畫出括號內的動作，再把兩個方向一同反轉。哪一步會不同？'],
  portal: ['路線未有使用傳送門。', '請孩子指出哪個落點會啟動傳送門，然後會到達哪裏？']
}
function overview(app, runs) {
  const report = evidenceFor(runs)
  const cols = [
    t('Idea', '概念'), t('Tasks', '任務'), t('Attempts', '嘗試'), t('First try, no help', '首次無提示完成'),
    t('Solved with help', '曾用提示後完成'), t('Fresh task, no help', '換題後無提示完成')
  ]
  const table = report.skills.map(s => `<tr><th scope="row">${esc(t(s.skill, skillNames[s.skill] || s.skill))}</th>
    <td>${s.goals}</td><td>${s.trials}</td><td>${s.first}</td><td>${s.withHelp}</td><td>${s.followUp}</td></tr>`).join('')
  const prompts = report.repeated.map(item => `<article class="panel stack compact">
      <b>${esc(worlds[item.world].name)} · ${item.count} ${t('different targets', '個不同目標')}</b>
      <p>${esc(t(item.observation, promptsZh[item.reason]?.[0] || item.observation))}</p>
      <p>${esc(t(item.next, promptsZh[item.reason]?.[1] || item.next))}</p>
      ${item.resolved ? `<small>${t('Later completed', '其後已完成')} ${item.resolved} / ${item.count}</small>` : ''}
    </article>`).join('')
  const points = [
    [report.plans, t('Replaced or undid a move before the first try', '首次提交前曾替換或撤銷操作')],
    [report.revisions, t('Revised a miss and succeeded', '改動後完成任務')],
    [report.oneChange, t('Changed one input between trials', '相鄰嘗試只改一項輸入')],
    [report.alternatives, t('Found a different solution', '同題找出另一種解法')],
    [report.predictions, t('Marked a prediction', '先標記預測位置')],
    [report.bridges, t('Rebuilt an idea in another model', '換模型完成任務')],
    [report.experiments, t('Free experiments', '自由實驗')],
    [runs.filter(r => r.counterexample).length, t('Tests that broke a claim', '找到反例的測試')],
    [report.models, t('Tried the guided gap model', '使用平移示範模型')],
    [app.book.data.puzzles.filter(code => !app.filter || parsePuzzleWorld(code) === app.filter).length, t('Saved puzzles', '已儲存的自創題')]
  ]
  return `<h3>${t('Mathematical ideas', '數學概念')}</h3>${table ?
    `<div class="notes-table" tabindex="0" role="region" aria-label="${t('Learning observations', '學習觀察')}"><table><thead><tr>${cols.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${table}</tbody></table></div>` :
    `<p class="muted">${t('No mission attempts yet. Let the child play first.', '暫時未有任務紀錄，先讓孩子玩一玩。')}</p>`}
    <p class="subtle">${t('“Fresh task” means a first attempt on a different task of the same kind, after a supported success. A blank history says nothing about ability.',
      '「換題後」指上次在支援下完成，這次在同類新任務首次嘗試便無需提示。沒有紀錄時，無法判斷孩子的能力。')}</p>
    <h3>${t('How the child explored', '孩子如何探究')}</h3>
    <div class="observations">${points.map(([n, value]) => `<div><strong>${n}</strong><span>${value}</span></div>`).join('')}</div>
    <h3>${t('Talk about it together', '一起探討')}</h3>
    ${prompts || `<p class="muted">${t('No repeated pattern across two different targets yet. Ask “Can you show me another way?”', '暫未在兩個不同目標看到相同情況。可以請孩子用另一種方法示範。')}</p>`}
    <details class="note"><summary>${t('How to read this record', '如何閱讀紀錄')}</summary>
      <div class="stack compact"><p>${t('Help includes hints, previews, stepping through before running, reusing an answer, the guided model and rule repair, even if later hidden. View changes and shadow paths are logged separately.',
        '提示、預覽、執行前逐步查看、重用解法、示範模型和規則修復，都算曾用支援，即使之後關掉也會保留。主動切換表徵和影子路徑另外記錄。')}</p>
      <p>${t('An unassisted first try is the first recorded submission on that task without the above help. Children may still use the model in front of them. Earlier changes and trial-and-error matter.',
        '首次無提示完成指在目前保留的紀錄中首次提交時沒有上述支援。孩子仍可操作眼前模型。請同時參考提交前的修改和試驗。')}</p>
      <p>${t('A different solution means a distinct accepted arrangement, path or set of inputs. A one-input change is observable. It does not establish intent. A suggestion requires the same pattern on at least two distinct tasks and targets without help.',
        '不同解法指可行的另一個排列、路徑或輸入組合。一次只改一項，無法單憑這點推斷實驗意圖。同一情況至少出現在兩個不同任務與目標，且未使用提示，才會提供跟進建議。')}</p>
      <p>${t('The display may start with less detail after unassisted first tries on different tasks. Use the picture icon to restore any view. These classroom observations still need to be validated with learners.',
        '在不同任務多次首次無提示完成後，系統可能簡化畫面。用圖片按鈕可隨時調回。這些規則用於課堂觀察，尚未經實證驗證。')}</p></div>
    </details>`
}
function parsePuzzleWorld(code) {
  return code.startsWith('#relay/') ? 'balance' : code.split('/')[1]
}

function timeline(runs, app) {
  if (!runs.length) return `<p>${t('No attempts in this view yet.', '暫時沒有相應紀錄。')}</p>`
  const n = app.historyLimit || 24
  const items = [...runs].reverse().slice(0, n).map(r => {
    const stamp = new Date(r.time).toLocaleString(t('en-GB', 'zh-Hant'), { dateStyle: 'short', timeStyle: 'short' })
    const label = r.free ? t('Explore', '自由實驗') : r.won ? t('Completed', '完成') : t('Tried', '嘗試')
    const changed = r.changed?.length ? `${t('Changed input positions', '改變的輸入位置')} ${r.changed.map(esc).join(', ')}` : ''
    const details = [r.prediction != null && `${t('Flag', '預測')} ${esc(r.prediction)}`, changed,
      r.revisedPlan && t('Edited before first try', '首次提交前曾調整'),
      r.demonstration && t('Guided demonstration', '引導示範'),
      r.repair && t('Retested the repair', '修復後再測試'),
      r.afterMiss && r.won && r.changed?.length && t('Revised after a miss', '未達目標後調整成功'),
      r.alternative && t('Another solution', '另一解法'), r.followUp && t('Fresh task after help', '撤除提示後換題'),
      r.transfer && t('Model switch', '轉換表徵')].filter(Boolean).join(' · ')
    return `<article class="entry-card stack compact">
      <div class="split"><strong>${esc(worlds[r.world].name)} · ${esc(r.title)}</strong><small>${esc(stamp)}</small></div>
      <div class="flex left"><span class="tag ${r.won ? 'good' : ''}">${label}</span>
        <span class="tag">${t('Try', '嘗試')} ${esc(r.attempt)}</span>
        <span class="tag">${t(['Picture','Sketch','Symbols'][r.view], ['圖像','簡圖','符號'][r.view]) || '—'}</span>
        <span class="tag warm">${r.hint ? t('Hint ', '提示 ') + esc(r.hint) : r.carried ? t('Help earlier this round', '同一輪曾用支援') :
          helped(r) ? t('With tool', '使用輔助') : t('No hints or preview', '沒有提示或預覽')}</span></div>
      <p class="run-text">${esc(r.detail)}</p>
      ${r.world === 'hopper' ? `<p>${t('Arrows', '指令')} ${r.input.map(n => esc(signed(n))).join('  ')} · ${t('Star', '星星')} ${esc(r.target)}</p>` : ''}
      ${details ? `<p>${details}</p>` : ''}
      ${r.tools.length ? `<small>${t('Tools', '工具')} · ${r.tools.map(esc).join(' · ')}</small>` : ''}
      ${r.edits.length ? `<details class="note"><summary>${t('Before submitting', '提交前的操作')} · ${r.edits.length}</summary>
        <ol>${r.edits.map(e => `<li>${esc(e)}</li>`).join('')}</ol></details>` : ''}
    </article>`
  }).join('')
  return items + (runs.length > n ? button('showMoreHistory', t('Earlier attempts', '查看更多'), 'soft') : '')
}

function archived(app) {
  const list = app.book.legacy.map(r => `<li>${['One hop','Two hops','Flip'][r.w]} · ★ ${r.target} · ${r.m.map(signed).join(' ')} · ${num(r.end)}${r.used ? ' · preview' : ''}</li>`)
  return `<p>${t('These older activities have their own records. They are separate from this book.', '舊活動各自儲存紀錄，與新版分開。')}</p>
    <div class="flex left"><a class="btn soft" href="classic.html">Reverse World</a>
      <a class="btn soft" href="diagnostic.html">Bunny Garden</a>
      <a class="btn soft" href="extended.html">Thinking Check</a></div>
    ${list.length ? `<details class="note"><summary>${t('Original Star Hopper runs', '舊版 Star Hopper')} · ${list.length}</summary><ol>${list.reverse().join('')}</ol></details>` : ''}`
}

export function openTeacher(app, tab = 'overview', retain = false) {
  if (!retain) { app.filter = ''; app.historyLimit = 24 }
  app.teacherTab = tab
  const { data, available } = app.book
  const runs = data.runs.filter(r => !app.filter || r.world === app.filter)
  const tabs = [['overview', t('Overview', '觀察摘要')], ['timeline', t('Attempts', '嘗試過程')], ['archive', t('Earlier activities', '舊版活動')]]
    .map(([key, label]) => button('teacherTab', label, 'seg', { value: key, active: key === tab })).join('')
  const filter = select('teacherWorld', t('Lab', '遊戲'), ['', ...Object.keys(worlds)], app.filter, 0, [t('All labs', '全部'), ...Object.values(worlds).map(w => w.name)])
  const body = tab === 'overview' ? overview(app, runs) : tab === 'timeline' ? timeline(runs, app) : archived(app)
  app.show(t('Teacher notes', '教師觀察'), 'GraduationCap', `<div class="split">
      <div class="segments sticky-tabs">${tabs}</div>
      ${button('language', t('繁體中文', 'English'), 'soft')}
    </div>
    <div class="split teacher-filters"><p class="muted">${t('Ask the child to show what they tried. The record alone cannot establish understanding.',
      '先請孩子示範自己的想法。紀錄只供觀察，不能用來判定能力。')}</p>${tab === 'archive' ? '' : filter}</div>
    ${body}
    <div class="stack compact panel"><p class="subtle">${available ?
      t(`This browser only. Up to ${capacity} attempts, 60 ideas and 30 puzzles. Anyone on this browser can see them. The three external experiments are separate.`,
        `只儲存在此瀏覽器，最多保留 ${capacity} 次嘗試、60 則想法和 30 個自創題。同一瀏覽器的使用者都能查看。三個外部練習獨立運作。`) :
      t('Storage is unavailable. Export before leaving this page.', '目前無法使用本機儲存，離開前請先匯出。')}</p>
    <div class="controls no-print">
      ${tool('paper', 'FileText', t('Paper challenges', '紙筆挑戰'), { cls: 'soft', value: app.filter || app.current.world })}
      ${tool('export', 'Download', t('Export all records', '匯出全部紀錄'), { cls: 'soft' })}
      ${tool('print', 'Printer', t('Print view', '列印目前畫面'), { cls: 'soft' })}
      ${tool('clear', 'CircleUserRound', t('New player', '更換玩家'), { cls: 'danger' })}
    </div></div>`, 'wide')
}
function download(app) {
  const data = app.book.data
  const payload = { version: 3, exportedAt: new Date().toISOString(), runs: data.runs,
    discoveries: data.discoveries, notes: data.notes, puzzles: data.puzzles }
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `math-thinking-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
export function teacherAction(app, act, val) {
  if (act === 'teacherTab') { app.historyLimit = 24; openTeacher(app, val, true); $('#dialog').scrollTop = 0 }
  if (act === 'teacherWorld') { app.filter = val; openTeacher(app, app.teacherTab, true) }
  if (act === 'showMoreHistory') { app.historyLimit += 24; openTeacher(app, 'timeline', true) }
  if (act === 'language') { chinese = !chinese; openTeacher(app, app.teacherTab, true) }
  if (act === 'print') window.print()
  if (act === 'export') download(app)
  if (act === 'clear') app.show(t('Ready for a new player?', '準備更換玩家？'), 'CircleUserRound',
    `<p>${t('This permanently clears this player’s new lab attempts, ideas, discoveries and puzzles from this browser. The older activities and external games are untouched.',
      '這將永久清除此瀏覽器的新版遊戲嘗試、想法、發現和自創題。舊版活動及外部練習會維持原樣。')}</p>
    <div class="controls">${button('teacher', t('Cancel', '取消'), 'soft')}
      ${tool('export', 'Download', t('Export first', '先匯出'), { cls: 'soft' })}
      ${button('eraseBook', t('Clear and start', '清除並開始'), 'danger')}</div>`, 'narrow')
  if (act === 'eraseBook') app.resetBook()
}
