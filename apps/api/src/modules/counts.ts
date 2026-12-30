import {
  s,
  q,
  z,
  Db,
  type Row,
  route,
  obj,
  id,
  text,
  reason,
  expectedVersion,
  admin,
  team,
  range,
  many,
  search,
  time,
  match,
  interval,
  contains,
  paginate,
  page,
  list,
  name,
  setFields,
  paused,
  allowed,
  guard,
  fail,
  checkVersion,
} from '../routes.js'
export const C = '/stock-counts/:countId',
  P = C + '/passes/:passId',
  operator = 'Assigned operator only.'
const countSql = q`select c.id count_id,r.reference,r.version,c.name,c.scope,c.state,
(select employee_id from count_participants where session_id=c.id and duty='operator' order by id desc limit 1) operator_id,
array(select employee_id from count_participants where session_id=c.id and duty='helper' and ended_at is null and employee_id is not null order by id) helper_ids,
c.notes,c.planned_at,c.started_at,c.released_at,c.ended_at,c.reviewer_id,c.cancel_reason,
(select id from count_passes where session_id=c.id and submitted_at is null and c.state in ('counting','recount')) open_pass_id,${paused} trading_paused
from count_sessions c join business_records r on r.id=c.record_id`
export async function count(db: Db, k: number, op = false, version?: number) {
  const row = await db.one(q`${countSql} where c.id=${k}`)
  if (op) allowed(row.operatorId === db.actor.id, 'NOT_OPERATOR')
  if (version !== undefined) checkVersion(row.version, version)
  return row
}
export async function updateCount(db: Db, k: number, fields: Row) {
  const c = await db.one(
    q`update count_sessions set ${setFields(fields)} where id=${k} and state not in ('completed','cancelled') returning record_id`,
  )
  await db.bump(c.recordId)
  return count(db, k)
}
async function assign(db: Db, k: number, b: Row) {
  const helpers: number[] = b.helperIds ?? []
  guard(
    !helpers.includes(b.operatorId) && new Set(helpers).size === helpers.length,
    'INVALID_BODY',
    'Check participants.',
    422,
  )
  await db.rows(
    q`update count_participants set ended_at=clock_timestamp() where session_id=${k} and ended_at is null`,
  )
  for (const employeeId of [b.operatorId, ...helpers]) {
    const who = await db.one(
      q`select staff_role(id) role from employees where id=${employeeId} and is_active`,
    )
    const duty = employeeId === b.operatorId ? 'operator' : 'helper'
    if (duty === 'operator')
      guard(team.includes(who.role), 'INVALID_OPERATOR', 'Choose an active operator.', 422)
    await db.insert('count_participants', {
      employeeId,
      sessionId: k,
      duty,
      assignedBy: db.actor.id,
    })
  }
}
route(
  'get',
  '/count-participants',
  'listCountParticipants',
  'stock-counts:read',
  page(obj({ employeeId: id, displayName: text, canOperate: z.boolean() })),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`select id employee_id,display_name,coalesce(staff_role(id) in ('manager','admin'),false) can_operate from employees where is_active and ${contains(q`display_name`, f.q)} and (${f.duty !== 'operator'} or staff_role(id) in ('admin','manager'))`,
      { employeeId: q`id`, displayName: q`display_name` },
      q`display_name`,
      q`id`,
    ),
  {
    query: list('employeeId displayName', {
      q: search,
      duty: z.enum(['operator', 'helper']).optional(),
    }),
  },
)
route(
  'get',
  '/stock-counts',
  'listCounts',
  'stock-counts:read',
  page(s.count),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`select * from (${countSql}) v where ${match(q`state`, f.state)} and ${match(q`reference`, f.reference)} and ${match(q`operator_id`, f.operatorId)} and ${interval(q`started_at`, f)}`,
      {
        countId: q`count_id`,
        name: q`name`,
        plannedAt: q`planned_at`,
        startedAt: q`started_at`,
        endedAt: q`ended_at`,
      },
      q`count_id desc`,
      q`count_id desc`,
    ),
  {
    query: list('countId name plannedAt startedAt endedAt', {
      ...range,
      state: many(s.countState),
      reference: search,
      operatorId: id.optional(),
    }),
  },
)
function schedule(b: Row) {
  guard(
    !b.plannedAt || Date.parse(b.plannedAt) > Date.now(),
    'INVALID_SCHEDULE',
    'Schedule a future time.',
    422,
  )
  return {
    name: b.name,
    plannedAt: b.plannedAt,
    notes: b.notes,
    state: b.plannedAt ? 'scheduled' : 'draft',
  }
}
route(
  'post',
  '/stock-counts',
  'createCount',
  'stock-counts:create',
  s.count,
  async (db, p, b) => {
    const recordId = await db.record('count', 'CNT-' + b.clientRequestId.toLowerCase())
    const row = await db.insert('count_sessions', { recordId, ...schedule(b) })
    await assign(db, row.id, b)
    return count(db, row.id)
  },
  { created: true, body: s.createCount, location: '/stock-counts/{countId}' },
)
route('get', C, 'getCount', 'stock-counts:read', s.count, async (db, p) => count(db, p.countId))
route(
  'patch',
  C,
  'editCount',
  'stock-counts:update',
  s.count,
  async (db, p, b) => {
    const old = await count(db, p.countId, false, b.expectedVersion)
    guard(['draft', 'scheduled'].includes(old.state) && Object.keys(b).length > 1)
    const next = { ...old, ...b }
    await assign(db, p.countId, next)
    return updateCount(db, p.countId, schedule(next))
  },
  { body: obj(s.draft).partial().extend({ expectedVersion }) },
)
route(
  'post',
  C + '/start',
  'startCount',
  'stock-counts:start',
  s.count,
  async (db, { countId: k }, b) => {
    const c = await count(db, k, true, b.expectedVersion)
    guard(['draft', 'scheduled'].includes(c.state))
    guard(
      !(await db.find(
        q`select from count_sessions where state not in ('draft','scheduled','completed','cancelled')`,
      )),
      'COUNT_ACTIVE',
      'Another full count is active.',
    )
    const hours = (await db.one(q`select business_hours from store_profiles`)).businessHours
    const now = (await db.one(q`select to_char(now() at time zone 'Asia/Phnom_Penh','HH24:MI') t`))
      .t
    const [open, close] = String(hours).split('-')
    guard(
      /^\d\d:\d\d-\d\d:\d\d$/.test(hours) && open < close && (now < open || now >= close),
      'STORE_OPEN',
      'Start after closing. Check store hours.',
    )
    await db.rows(q`insert into count_lines(session_id,edition_id,expected_qty,held_qty,book_code,title,shelf_label,storage_label,balance_version,snapshot_at)
 select ${k},e.id,b.free_qty,b.held_qty,e.book_code,e.title,h.name,t.name,b.version,now() from book_editions e join stock_balances b on b.id=e.id left join location_labels h on h.id=e.shelf_label_id left join location_labels t on t.id=e.storage_label_id where e.status='active' or (e.status='inactive' and b.posted_qty>0) order by e.id`)
    guard(await db.find(q`select from count_lines where session_id=${k}`), 'EMPTY_COUNT')
    await db.insert('count_passes', { sessionId: k, passNo: 1 })
    return updateCount(db, k, { state: 'counting', startedAt: q`now()` })
  },
  { body: s.command, access: operator },
)
route(
  'post',
  C + '/transfer',
  'transferCount',
  'stock-counts:transfer',
  s.count,
  async (db, { countId: k }, b) => {
    const c = await count(db, k, false, b.expectedVersion)
    guard(c.operatorId !== b.operatorId && !['completed', 'cancelled'].includes(c.state))
    await assign(db, k, { ...b, helperIds: c.helperIds.filter((i: number) => i !== b.operatorId) })
    await db.audit(
      'transfer',
      'count',
      k,
      b.reason,
      { operatorId: c.operatorId },
      { operatorId: b.operatorId },
    )
    return updateCount(db, k, { state: c.state })
  },
  { roles: admin, body: obj({ expectedVersion, operatorId: id, reason }) },
)
async function pass(db: Db, p: Row, b?: Row) {
  const c = await count(db, p.countId, true, b?.expectedVersion)
  guard(c.openPassId === p.passId, 'PASS_CLOSED', 'Refresh this count.')
  return db.one(
    q`select * from count_passes where session_id=${p.countId} and id=${p.passId} and submitted_at is null`,
  )
}
const lines = (p: Row) =>
  q`select v.line_id,v.pass_id,v.book_code,v.title,v.shelf_label,v.storage_label,coalesce(v.revision,0) revision,v.shelf_qty,v.storage_qty,v.physical_qty::text physical_qty,v.saved_at,e.physical_counter from blind_count_entry v join count_lines cl on cl.id=v.line_id join book_editions b on b.id=cl.edition_id left join latest_count_entries e on e.line_id=v.line_id and e.pass_id=v.pass_id where v.session_id=${p.countId} and v.pass_id=${p.passId}`
route(
  'get',
  P + '/lines',
  'getBlindSheet',
  'stock-counts:read-sheet',
  s.sheet,
  async (db, p, b, f) => {
    const a = await pass(db, p)
    const totals = await db.one(
      q`select count(*)::int total_lines,count(physical_qty)::int complete_lines,(count(*)-count(physical_qty))::int remaining_lines,round(100.0*count(physical_qty)/nullif(count(*),0),2)::text percent_complete,max(saved_at) last_saved_at from blind_count_entry where pass_id=${p.passId}`,
    )
    const progress =
      f.progress === 'unchecked'
        ? q`v.shelf_qty is null and v.storage_qty is null`
        : f.progress === 'incomplete'
          ? q`v.physical_qty is null`
          : f.progress === 'complete'
            ? q`v.physical_qty is not null`
            : q`true`
    return {
      passId: a.id,
      passNo: a.passNo,
      ...totals,
      lines: await paginate(
        db,
        f,
        q`${lines(p)} and ${progress} and ${match(q`v.shelf_label`, f.shelf)} and ${match(q`b.category_id`, f.categoryId)} and ${contains(q`concat_ws(' ',v.title,v.book_code)`, f.q)}`,
        {
          lineId: q`v.line_id`,
          title: q`v.title`,
          bookCode: q`v.book_code`,
          shelfLabel: q`v.shelf_label`,
        },
        q`v.line_id`,
        q`v.line_id`,
      ),
    }
  },
  {
    access: operator,
    query: list('lineId title bookCode shelfLabel', {
      q: search,
      shelf: search,
      categoryId: many(id),
      progress: z.enum(['unchecked', 'incomplete', 'complete']).optional(),
    }),
  },
)
route(
  'put',
  P + '/lines/:lineId/revisions/:revision',
  'saveCountRevision',
  'stock-counts:enter',
  s.blind,
  async (db, p, b) => {
    await pass(db, p)
    const line = await db.one(q`${lines(p)} and v.line_id=${p.lineId}`)
    const conflict = 'Refresh this line before saving.'
    if (p.revision <= line.revision) {
      const r = await db.one(
        q`select * from count_entries where pass_id=${p.passId} and line_id=${p.lineId} and revision=${p.revision}`,
      )
      guard(
        r.enteredBy === db.actor.id &&
          r.shelfQty === b.shelfQty &&
          r.storageQty === b.storageQty &&
          r.physicalCounter === b.physicalCounter,
        'REVISION_CONFLICT',
        conflict,
      )
      return {
        ...line,
        ...b,
        revision: r.revision,
        physicalQty: r.physicalQty === null ? null : String(r.physicalQty),
        savedAt: r.savedAt,
      }
    }
    guard(p.revision === line.revision + 1, 'REVISION_CONFLICT', conflict)
    await db.insert('count_entries', {
      sessionId: p.countId,
      passId: p.passId,
      lineId: p.lineId,
      revision: p.revision,
      enteredBy: db.actor.id,
      ...b,
    })
    return db.one(q`${lines(p)} and v.line_id=${p.lineId}`)
  },
  { body: s.saveEntry, access: operator },
)
export const differences = (k: number) =>
  q`select d.* from discrepancies d join count_lines l on d.line_id=l.id where l.session_id=${k}`
route(
  'post',
  P + '/submit',
  'submitPass',
  'stock-counts:submit',
  s.count,
  async (db, p, b) => {
    const a = await pass(db, p, b),
      k = p.countId
    const blanks = await db.rows(
      q`select line_id,shelf_qty,storage_qty from blind_count_entry where pass_id=${a.id} and physical_qty is null order by line_id limit 50`,
    )
    if (blanks.length)
      fail(
        422,
        'INCOMPLETE_PASS',
        'Enter both quantities before submitting.',
        blanks.flatMap((x) =>
          ['shelfQty', 'storageQty']
            .filter((y) => x[y] === null)
            .map((y) => ({
              path: 'lines.' + x.lineId + '.' + y,
              code: 'REQUIRED',
              message: 'Enter zero if empty.',
            })),
        ),
      )
    await db.rows(
      q`update count_passes set submitted_at=clock_timestamp(),submitted_by=${db.actor.id} where id=${a.id}`,
    )
    if (a.passNo === 1) {
      const mismatches = await db.rows(
        q`select l.id,e.id entry from count_lines l join latest_count_entries e on e.line_id=l.id where e.pass_id=${a.id} and e.physical_qty<>l.expected_qty`,
      )
      for (const x of mismatches)
        await db.insert('discrepancies', {
          recordId: await db.record('difference'),
          lineId: x.id,
          firstEntryId: x.entry,
        })
      return updateCount(db, k, { state: mismatches.length ? 'submitted' : 'review' })
    }
    await db.rows(q`update discrepancies d set state=case when e.physical_qty=l.expected_qty then 'resolved' else 'investigating' end,
 verified_entry_id=case when e.physical_qty=l.expected_qty then e.id end,
 resolution=case when e.physical_qty=l.expected_qty then 'Matched after recount' end,
 resolved_by=case when e.physical_qty=l.expected_qty then ${db.actor.id}::int end,
 resolved_at=case when e.physical_qty=l.expected_qty then clock_timestamp() end
 from latest_count_entries e join count_lines l on l.id=e.line_id where d.line_id=l.id and d.state='recount' and e.pass_id=${a.id}`)
    return updateCount(db, k, { state: 'review' })
  },
  { body: s.command, access: operator },
)
route(
  'post',
  C + '/recounts',
  'startRecount',
  'stock-counts:recount',
  s.count,
  async (db, { countId: k }, b) => {
    const c = await count(db, k, true, b.expectedVersion)
    guard(!c.releasedAt && ['submitted', 'review'].includes(c.state))
    const waiting = await db.rows(
      q`${differences(k)} and d.state in ('recount','investigating') and d.verified_entry_id is null`,
    )
    guard(waiting.length, 'NO_RECOUNT_REQUIRED')
    for (const d of waiting)
      await db.rows(q`update discrepancies set state='recount' where id=${d.id}`)
    await db.rows(
      q`insert into count_passes(session_id,pass_no) select ${k},max(pass_no)+1 from count_passes where session_id=${k}`,
    )
    return updateCount(db, k, { state: 'recount' })
  },
  { body: s.command, access: operator },
)
for (const action of ['release', 'complete', 'cancel'])
  route(
    'post',
    C + '/' + action,
    action === 'release' ? 'releaseCountPause' : action + 'Count',
    'stock-counts:' + action,
    s.count,
    async (db, { countId: k }, b) => {
      const c = await count(db, k, false, b.expectedVersion)
      guard(!['completed', 'cancelled'].includes(c.state))
      const open = await db.rows(q`${differences(k)} and d.state<>'resolved'`)
      if (action === 'cancel') {
        allowed(db.actor.role === 'admin' || c.operatorId === db.actor.id)
        guard(
          !open.some((x) => x.verifiedEntryId || x.state === 'pending'),
          'UNRESOLVED_RISK',
          'Resolve verified differences before cancelling.',
        )
        return updateCount(db, k, {
          state: 'cancelled',
          endedAt: q`clock_timestamp()`,
          releasedAt: c.startedAt ? (c.releasedAt ?? q`clock_timestamp()`) : null,
          cancelReason: b.reason,
        })
      }
      guard(['review', 'pending'].includes(c.state) && !c.openPassId)
      if (action === 'release') {
        guard(!c.releasedAt && !open.some((x) => !x.verifiedEntryId), 'UNVERIFIED_LINES')
        return updateCount(db, k, { releasedAt: q`clock_timestamp()` })
      }
      guard(!open.length, 'UNRESOLVED_DIFFERENCES')
      return updateCount(db, k, {
        state: 'completed',
        endedAt: q`clock_timestamp()`,
        reviewerId: db.actor.id,
        releasedAt: c.releasedAt ?? q`clock_timestamp()`,
      })
    },
    {
      body: action === 'cancel' ? obj({ expectedVersion, reason }) : s.command,
      access: action === 'cancel' ? 'Admin or assigned operator.' : 'All safeguards required.',
    },
  )
route(
  'get',
  C + '/report',
  'getCountReport',
  'stock-counts:read-report',
  s.report,
  async (db, { countId: k }) => {
    const c = await count(db, k)
    guard(c.state === 'completed', 'REPORT_UNAVAILABLE')
    return {
      count: c,
      ...(await db.one(
        q`select count(*)::text total_titles,(count(*) filter(where verified_difference=0))::text matching_titles,(count(*) filter(where verified_difference<0))::text shortage_titles,(count(*) filter(where verified_difference>0))::text excess_titles,sum(greatest(-verified_difference,0))::text shortage_units,sum(greatest(verified_difference,0))::text excess_units,sum(abs(verified_difference))::text absolute_units,sum(verified_difference)::text net_units from count_results where session_id=${k}`,
      )),
      ...(await db.one(
        q`select first_pct::text first_accuracy_pct, verified_pct::text final_accuracy_pct from count_accuracy where session_id=${k}`,
      )),
    }
  },
)
