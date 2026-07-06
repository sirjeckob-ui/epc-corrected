import { db } from "@/db";
import { employees, priorityEnum, projectStageEnum, projectTasks, projectUpdates, projects, taskStatusEnum } from "@/db/schema";
import { addEmployee, addProjectUpdate, addTask, createProject, updateProject, updateTaskStatus } from "./actions";
import { desc, eq } from "drizzle-orm";
import type { ReactNode } from "react";

export const dynamic = "force-dynamic";

const stageLabels: Record<(typeof projectStageEnum.enumValues)[number], string> = {
  lead: "Lead",
  survey: "Site Survey",
  design: "Engineering Design",
  permitting: "Permitting / Utility",
  procurement: "Procurement",
  installation: "Installation",
  inspection: "Inspection",
  commissioning: "Commissioning",
  completed: "Completed",
  on_hold: "On Hold",
};

const priorityLabels: Record<(typeof priorityEnum.enumValues)[number], string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

const taskStatusLabels: Record<(typeof taskStatusEnum.enumValues)[number], string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
};

const stageColor: Record<(typeof projectStageEnum.enumValues)[number], string> = {
  lead: "bg-slate-100 text-slate-700 ring-slate-200",
  survey: "bg-sky-100 text-sky-700 ring-sky-200",
  design: "bg-indigo-100 text-indigo-700 ring-indigo-200",
  permitting: "bg-violet-100 text-violet-700 ring-violet-200",
  procurement: "bg-amber-100 text-amber-800 ring-amber-200",
  installation: "bg-orange-100 text-orange-800 ring-orange-200",
  inspection: "bg-cyan-100 text-cyan-800 ring-cyan-200",
  commissioning: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  completed: "bg-green-100 text-green-800 ring-green-200",
  on_hold: "bg-rose-100 text-rose-800 ring-rose-200",
};

const inputClass =
  "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-amber-400 focus:ring-4 focus:ring-amber-100";
const labelClass = "text-xs font-semibold uppercase tracking-wide text-slate-500";

function money(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatNumber(value: number, suffix = "") {
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value)}${suffix}`;
}

function formatDate(value: Date | string | null) {
  if (!value) return "No date";
  const date = value instanceof Date ? value : new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "No date";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function daysUntil(value: string | null) {
  if (!value) return null;
  const today = new Date();
  const target = new Date(`${value}T12:00:00`);
  const diff = target.getTime() - today.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function projectHealth(progress: number, targetDate: string | null, stage: keyof typeof stageLabels) {
  if (stage === "completed") return { label: "Finished", className: "text-emerald-700 bg-emerald-50" };
  if (stage === "on_hold") return { label: "Needs attention", className: "text-rose-700 bg-rose-50" };
  const days = daysUntil(targetDate);
  if (days !== null && days < 0) return { label: "Overdue", className: "text-rose-700 bg-rose-50" };
  if (days !== null && days <= 7 && progress < 90) return { label: "Due soon", className: "text-amber-700 bg-amber-50" };
  return { label: "On track", className: "text-sky-700 bg-sky-50" };
}

function todayPlus(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

async function seedIfEmpty() {
  const existingEmployees = await db.select().from(employees).limit(1);

  if (existingEmployees.length === 0) {
    await db.insert(employees).values([
      { name: "Aarav Patel", role: "Project Manager", phone: "555-0101", email: "aarav@solarepc.local", pin: "1111" },
      { name: "Mia Johnson", role: "Site Lead", phone: "555-0102", email: "mia@solarepc.local", pin: "2222" },
      { name: "Luis Garcia", role: "Electrician", phone: "555-0103", email: "luis@solarepc.local", pin: "3333" },
    ]);
  }

  const existingProjects = await db.select().from(projects).limit(1);
  if (existingProjects.length > 0) return;

  const team = await db.select().from(employees).orderBy(employees.id);
  const manager = team[0]?.id ?? null;
  const siteLead = team[1]?.id ?? null;
  const electrician = team[2]?.id ?? null;

  const seededProjects = await db
    .insert(projects)
    .values([
      {
        projectCode: "SOL-1001",
        customerName: "Green Valley Market",
        siteAddress: "812 Sunflower Ave, Mesa, AZ",
        systemSizeKw: "84.50",
        contractValue: 218000,
        stage: "installation",
        priority: "urgent",
        progress: 68,
        assignedEmployeeId: siteLead,
        startDate: todayPlus(-28),
        targetDate: todayPlus(9),
        notes: "Roof anchors complete. Crew is wiring inverter room this week.",
      },
      {
        projectCode: "SOL-1002",
        customerName: "North Ridge School",
        siteAddress: "44 Ridge Road, Austin, TX",
        systemSizeKw: "156.00",
        contractValue: 412000,
        stage: "permitting",
        priority: "high",
        progress: 32,
        assignedEmployeeId: manager,
        startDate: todayPlus(-12),
        targetDate: todayPlus(35),
        notes: "Waiting for utility interconnection comments and city plan review.",
      },
      {
        projectCode: "SOL-1003",
        customerName: "Horizon Foods Warehouse",
        siteAddress: "2900 Industrial Pkwy, Fresno, CA",
        systemSizeKw: "240.00",
        contractValue: 635000,
        stage: "procurement",
        priority: "normal",
        progress: 44,
        assignedEmployeeId: electrician,
        startDate: todayPlus(-18),
        targetDate: todayPlus(22),
        notes: "Modules arrived. Racking shipment scheduled next Monday.",
      },
    ])
    .returning({ id: projects.id, stage: projects.stage, progress: projects.progress });

  await db.insert(projectTasks).values([
    { projectId: seededProjects[0].id, title: "Complete DC string wiring", status: "in_progress", ownerEmployeeId: electrician, dueDate: todayPlus(3) },
    { projectId: seededProjects[0].id, title: "Schedule city rough inspection", status: "todo", ownerEmployeeId: siteLead, dueDate: todayPlus(6) },
    { projectId: seededProjects[1].id, title: "Submit revised single-line diagram", status: "blocked", ownerEmployeeId: manager, dueDate: todayPlus(2) },
    { projectId: seededProjects[2].id, title: "Confirm racking delivery window", status: "in_progress", ownerEmployeeId: siteLead, dueDate: todayPlus(5) },
  ]);

  if (manager && siteLead && electrician) {
    await db.insert(projectUpdates).values([
      {
        projectId: seededProjects[0].id,
        employeeId: siteLead,
        title: "Array install moving well",
        note: "Mounted 70% of modules and completed safety walk. Need lift for last south roof section.",
        stage: "installation",
        progressAfter: 68,
        blockers: "Lift availability Friday morning.",
        hoursWorked: "7.50",
      },
      {
        projectId: seededProjects[1].id,
        employeeId: manager,
        title: "Permit response submitted",
        note: "Uploaded structural letter and updated plan sheet to city portal.",
        stage: "permitting",
        progressAfter: 32,
        blockers: "Utility engineer has not approved transformer location.",
        hoursWorked: "2.00",
      },
      {
        projectId: seededProjects[2].id,
        employeeId: electrician,
        title: "Procurement check",
        note: "Verified module counts against packing slips and staged pallets by roof zone.",
        stage: "procurement",
        progressAfter: 44,
        blockers: null,
        hoursWorked: "3.25",
      },
    ]);
  }
}

export default async function HomePage() {
  await seedIfEmpty();

  const [team, projectRows, taskRows, updateRows] = await Promise.all([
    db.select().from(employees).orderBy(employees.name),
    db
      .select({ project: projects, employeeName: employees.name })
      .from(projects)
      .leftJoin(employees, eq(projects.assignedEmployeeId, employees.id))
      .orderBy(desc(projects.updatedAt), desc(projects.createdAt)),
    db
      .select({ task: projectTasks, projectCode: projects.projectCode, customerName: projects.customerName, employeeName: employees.name })
      .from(projectTasks)
      .leftJoin(projects, eq(projectTasks.projectId, projects.id))
      .leftJoin(employees, eq(projectTasks.ownerEmployeeId, employees.id))
      .orderBy(projectTasks.dueDate, projectTasks.id),
    db
      .select({ update: projectUpdates, projectCode: projects.projectCode, customerName: projects.customerName, employeeName: employees.name })
      .from(projectUpdates)
      .leftJoin(projects, eq(projectUpdates.projectId, projects.id))
      .leftJoin(employees, eq(projectUpdates.employeeId, employees.id))
      .orderBy(desc(projectUpdates.createdAt))
      .limit(8),
  ]);

  const projectList = projectRows.map((row) => ({ ...row.project, employeeName: row.employeeName ?? "Unassigned" }));
  const activeProjects = projectList.filter((project) => project.stage !== "completed");
  const completedProjects = projectList.length - activeProjects.length;
  const averageProgress = projectList.length
    ? Math.round(projectList.reduce((sum, project) => sum + project.progress, 0) / projectList.length)
    : 0;
  const totalContractValue = projectList.reduce((sum, project) => sum + project.contractValue, 0);
  const totalKw = projectList.reduce((sum, project) => sum + Number(project.systemSizeKw), 0);
  const blockedTasks = taskRows.filter((row) => row.task.status === "blocked").length;
  const dueSoonTasks = taskRows.filter((row) => {
    const days = daysUntil(row.task.dueDate);
    return row.task.status !== "done" && days !== null && days <= 7;
  }).length;

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,#fef3c7,transparent_32rem),linear-gradient(135deg,#f8fafc,#eef2ff)] px-4 py-6 text-slate-950 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <section className="overflow-hidden rounded-[2rem] bg-slate-950 text-white shadow-2xl shadow-slate-300">
          <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.25fr_0.75fr] lg:p-10">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-amber-300">Solar EPC Command Center</p>
              <h1 className="mt-4 max-w-3xl text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl">
                Track every solar job from survey to commissioning.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
                Employees can post field updates, hours, blockers, and task status. You get one live dashboard for project progress, deadlines, workload, and revenue.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#employee-portal" className="rounded-full bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-300">
                  Employee update portal
                </a>
                <a href="#owner-dashboard" className="rounded-full border border-white/20 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10">
                  Owner dashboard
                </a>
              </div>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/10 p-5 backdrop-blur">
              <p className="text-sm font-semibold text-slate-300">Today&apos;s snapshot</p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <MetricCard label="Active projects" value={String(activeProjects.length)} dark />
                <MetricCard label="Avg. progress" value={`${averageProgress}%`} dark />
                <MetricCard label="Open blockers" value={String(blockedTasks)} dark />
                <MetricCard label="Due this week" value={String(dueSoonTasks)} dark />
              </div>
            </div>
          </div>
        </section>

        <section id="owner-dashboard" className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Contract pipeline" value={money(totalContractValue)} helper="Total value in the system" />
          <MetricCard label="Solar capacity" value={formatNumber(totalKw, " kW")} helper="Designed / in progress" />
          <MetricCard label="Completed jobs" value={String(completedProjects)} helper="Commissioned projects" />
          <MetricCard label="Team members" value={String(team.length)} helper="Employees with access" />
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
          <div className="rounded-[1.75rem] bg-white p-5 shadow-xl shadow-slate-200/70 ring-1 ring-slate-200 sm:p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-amber-600">Owner view</p>
                <h2 className="text-2xl font-black tracking-tight text-slate-950">Project pipeline</h2>
              </div>
              <p className="text-sm text-slate-500">Update assignment, priority, stage, and target dates.</p>
            </div>

            <div className="mt-5 space-y-4">
              {projectList.map((project) => {
                const health = projectHealth(project.progress, project.targetDate, project.stage);
                return (
                  <article key={project.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-slate-950 px-3 py-1 text-xs font-bold text-white">{project.projectCode}</span>
                          <span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${stageColor[project.stage]}`}>{stageLabels[project.stage]}</span>
                          <span className={`rounded-full px-3 py-1 text-xs font-bold ${health.className}`}>{health.label}</span>
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600 ring-1 ring-slate-200">{priorityLabels[project.priority]}</span>
                        </div>
                        <h3 className="mt-3 text-xl font-black text-slate-950">{project.customerName}</h3>
                        <p className="mt-1 text-sm text-slate-600">{project.siteAddress}</p>
                        <div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-3">
                          <span><strong className="text-slate-900">Assigned:</strong> {project.employeeName}</span>
                          <span><strong className="text-slate-900">Size:</strong> {project.systemSizeKw} kW</span>
                          <span><strong className="text-slate-900">Target:</strong> {formatDate(project.targetDate)}</span>
                        </div>
                        <div className="mt-4">
                          <div className="flex justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
                            <span>Progress</span>
                            <span>{project.progress}%</span>
                          </div>
                          <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200">
                            <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500" style={{ width: `${project.progress}%` }} />
                          </div>
                        </div>
                      </div>

                      <form action={updateProject} className="grid w-full gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200 lg:max-w-sm">
                        <input type="hidden" name="projectId" value={project.id} />
                        <div className="grid grid-cols-2 gap-3">
                          <label className={labelClass}>
                            Stage
                            <select name="stage" defaultValue={project.stage} className={inputClass}>
                              {projectStageEnum.enumValues.map((stage) => (
                                <option key={stage} value={stage}>{stageLabels[stage]}</option>
                              ))}
                            </select>
                          </label>
                          <label className={labelClass}>
                            Priority
                            <select name="priority" defaultValue={project.priority} className={inputClass}>
                              {priorityEnum.enumValues.map((priority) => (
                                <option key={priority} value={priority}>{priorityLabels[priority]}</option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <label className={labelClass}>
                            Progress %
                            <input name="progress" type="number" min="0" max="100" defaultValue={project.progress} className={inputClass} />
                          </label>
                          <label className={labelClass}>
                            Target date
                            <input name="targetDate" type="date" defaultValue={project.targetDate ?? ""} className={inputClass} />
                          </label>
                        </div>
                        <label className={labelClass}>
                          Assign to
                          <select name="assignedEmployeeId" defaultValue={project.assignedEmployeeId ?? 0} className={inputClass}>
                            <option value="0">Unassigned</option>
                            {team.map((employee) => (
                              <option key={employee.id} value={employee.id}>{employee.name}</option>
                            ))}
                          </select>
                        </label>
                        <label className={labelClass}>
                          Notes
                          <textarea name="notes" rows={2} defaultValue={project.notes ?? ""} className={inputClass} />
                        </label>
                        <button className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white transition hover:bg-slate-800">Save project</button>
                      </form>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          <div className="grid gap-6">
            <FormPanel title="Add new project" eyebrow="Manager tool" description="Create a customer job and assign the first owner.">
              <form action={createProject} className="grid gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className={labelClass}>Project code<input name="projectCode" placeholder="SOL-1004" className={inputClass} /></label>
                  <label className={labelClass}>System kW<input name="systemSizeKw" type="number" step="0.01" placeholder="75.5" className={inputClass} /></label>
                </div>
                <label className={labelClass}>Customer name<input name="customerName" required placeholder="Customer or company" className={inputClass} /></label>
                <label className={labelClass}>Site address<textarea name="siteAddress" required rows={2} placeholder="Full project address" className={inputClass} /></label>
                <div className="grid grid-cols-2 gap-3">
                  <label className={labelClass}>Contract value<input name="contractValue" type="number" min="0" placeholder="125000" className={inputClass} /></label>
                  <label className={labelClass}>Progress %<input name="progress" type="number" min="0" max="100" defaultValue="0" className={inputClass} /></label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className={labelClass}>Stage<select name="stage" defaultValue="lead" className={inputClass}>{projectStageEnum.enumValues.map((stage) => <option key={stage} value={stage}>{stageLabels[stage]}</option>)}</select></label>
                  <label className={labelClass}>Priority<select name="priority" defaultValue="normal" className={inputClass}>{priorityEnum.enumValues.map((priority) => <option key={priority} value={priority}>{priorityLabels[priority]}</option>)}</select></label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className={labelClass}>Start date<input name="startDate" type="date" className={inputClass} /></label>
                  <label className={labelClass}>Target date<input name="targetDate" type="date" className={inputClass} /></label>
                </div>
                <label className={labelClass}>Assign to<select name="assignedEmployeeId" className={inputClass}><option value="0">Unassigned</option>{team.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>
                <label className={labelClass}>Internal notes<textarea name="notes" rows={3} placeholder="Scope, materials, special requirements" className={inputClass} /></label>
                <button className="rounded-xl bg-amber-400 px-4 py-3 text-sm font-black text-slate-950 transition hover:bg-amber-300">Create project</button>
              </form>
            </FormPanel>

            <FormPanel title="Add employee access" eyebrow="Team" description="Give employees a simple PIN record for field check-ins.">
              <form action={addEmployee} className="grid gap-3">
                <label className={labelClass}>Name<input name="name" required placeholder="Employee name" className={inputClass} /></label>
                <div className="grid grid-cols-2 gap-3">
                  <label className={labelClass}>Role<input name="role" placeholder="Installer, PM, Electrician" className={inputClass} /></label>
                  <label className={labelClass}>PIN<input name="pin" placeholder="1234" maxLength={12} className={inputClass} /></label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className={labelClass}>Phone<input name="phone" placeholder="555-0104" className={inputClass} /></label>
                  <label className={labelClass}>Email<input name="email" type="email" placeholder="name@company.com" className={inputClass} /></label>
                </div>
                <button className="rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white transition hover:bg-slate-800">Add employee</button>
              </form>
            </FormPanel>
          </div>
        </section>

        <section id="employee-portal" className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <FormPanel title="Employee progress update" eyebrow="Field portal" description="Employees choose their name and job, then report work completed, hours, blockers, and new percentage.">
            <form action={addProjectUpdate} className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <label className={labelClass}>Employee<select name="employeeId" required className={inputClass}>{team.map((employee) => <option key={employee.id} value={employee.id}>{employee.name} — {employee.role}</option>)}</select></label>
                <label className={labelClass}>Project<select name="projectId" required className={inputClass}>{projectList.map((project) => <option key={project.id} value={project.id}>{project.projectCode} · {project.customerName}</option>)}</select></label>
              </div>
              <label className={labelClass}>Update title<input name="title" required placeholder="Example: Modules installed on west roof" className={inputClass} /></label>
              <label className={labelClass}>Work notes<textarea name="note" required rows={4} placeholder="What was completed today? What is next?" className={inputClass} /></label>
              <div className="grid grid-cols-3 gap-3">
                <label className={labelClass}>Stage<select name="stage" defaultValue="installation" className={inputClass}>{projectStageEnum.enumValues.map((stage) => <option key={stage} value={stage}>{stageLabels[stage]}</option>)}</select></label>
                <label className={labelClass}>Progress %<input name="progressAfter" type="number" min="0" max="100" defaultValue="50" className={inputClass} /></label>
                <label className={labelClass}>Hours<input name="hoursWorked" type="number" step="0.25" min="0" defaultValue="0" className={inputClass} /></label>
              </div>
              <label className={labelClass}>Blockers / materials needed<textarea name="blockers" rows={2} placeholder="Leave blank if there are no blockers" className={inputClass} /></label>
              <button className="rounded-xl bg-emerald-500 px-4 py-3 text-sm font-black text-white transition hover:bg-emerald-400">Submit update</button>
            </form>
          </FormPanel>

          <div className="rounded-[1.75rem] bg-white p-5 shadow-xl shadow-slate-200/70 ring-1 ring-slate-200 sm:p-6">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-emerald-600">Live activity</p>
                <h2 className="text-2xl font-black tracking-tight">Recent employee updates</h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{updateRows.length} latest</span>
            </div>
            <div className="mt-5 space-y-4">
              {updateRows.map((row) => (
                <article key={row.update.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-slate-950 px-3 py-1 text-xs font-bold text-white">{row.projectCode}</span>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${stageColor[row.update.stage]}`}>{stageLabels[row.update.stage]}</span>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">{row.update.progressAfter}%</span>
                  </div>
                  <h3 className="mt-3 font-black text-slate-950">{row.update.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{row.update.note}</p>
                  {row.update.blockers ? <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">Blocker: {row.update.blockers}</p> : null}
                  <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-slate-500">
                    <span>{row.employeeName ?? "Employee"}</span>
                    <span>{row.customerName}</span>
                    <span>{row.update.hoursWorked} hrs</span>
                    <span>{formatDate(row.update.createdAt)}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[1.75rem] bg-white p-5 shadow-xl shadow-slate-200/70 ring-1 ring-slate-200 sm:p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-sky-600">Task board</p>
                <h2 className="text-2xl font-black tracking-tight">Open milestones and blockers</h2>
              </div>
              <p className="text-sm text-slate-500">Crews can update status as work moves.</p>
            </div>
            <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200">
              <div className="grid grid-cols-[1.25fr_0.8fr_0.65fr_0.75fr] gap-3 bg-slate-950 px-4 py-3 text-xs font-bold uppercase tracking-wide text-white">
                <span>Task</span><span>Owner</span><span>Due</span><span>Status</span>
              </div>
              {taskRows.map((row) => {
                const days = daysUntil(row.task.dueDate);
                return (
                  <div key={row.task.id} className="grid grid-cols-1 gap-3 border-t border-slate-200 px-4 py-4 text-sm sm:grid-cols-[1.25fr_0.8fr_0.65fr_0.75fr] sm:items-center">
                    <div>
                      <p className="font-bold text-slate-950">{row.task.title}</p>
                      <p className="text-xs text-slate-500">{row.projectCode} · {row.customerName}</p>
                    </div>
                    <span className="font-semibold text-slate-600">{row.employeeName ?? "Unassigned"}</span>
                    <span className={`font-bold ${days !== null && days < 0 && row.task.status !== "done" ? "text-rose-600" : "text-slate-600"}`}>{formatDate(row.task.dueDate)}</span>
                    <form action={updateTaskStatus} className="flex gap-2">
                      <input type="hidden" name="taskId" value={row.task.id} />
                      <select name="status" defaultValue={row.task.status} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-sky-400 focus:ring-4 focus:ring-sky-100">
                        {taskStatusEnum.enumValues.map((status) => <option key={status} value={status}>{taskStatusLabels[status]}</option>)}
                      </select>
                      <button className="rounded-xl bg-slate-950 px-3 py-2 text-xs font-bold text-white">Save</button>
                    </form>
                  </div>
                );
              })}
            </div>
          </div>

          <FormPanel title="Add task or milestone" eyebrow="Planning" description="Break a project into clear crew actions with owners and due dates.">
            <form action={addTask} className="grid gap-3">
              <label className={labelClass}>Project<select name="projectId" required className={inputClass}>{projectList.map((project) => <option key={project.id} value={project.id}>{project.projectCode} · {project.customerName}</option>)}</select></label>
              <label className={labelClass}>Task title<input name="title" required placeholder="Example: Submit utility PTO request" className={inputClass} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className={labelClass}>Owner<select name="ownerEmployeeId" className={inputClass}><option value="0">Unassigned</option>{team.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>
                <label className={labelClass}>Due date<input name="dueDate" type="date" className={inputClass} /></label>
              </div>
              <label className={labelClass}>Status<select name="status" defaultValue="todo" className={inputClass}>{taskStatusEnum.enumValues.map((status) => <option key={status} value={status}>{taskStatusLabels[status]}</option>)}</select></label>
              <button className="rounded-xl bg-sky-500 px-4 py-3 text-sm font-black text-white transition hover:bg-sky-400">Add task</button>
            </form>
          </FormPanel>
        </section>
      </div>
    </main>
  );
}

function MetricCard({ label, value, helper, dark = false }: { label: string; value: string; helper?: string; dark?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ring-1 ${dark ? "bg-white/10 ring-white/10" : "bg-white shadow-xl shadow-slate-200/70 ring-slate-200"}`}>
      <p className={`text-xs font-bold uppercase tracking-wide ${dark ? "text-slate-300" : "text-slate-500"}`}>{label}</p>
      <p className={`mt-2 text-2xl font-black tracking-tight ${dark ? "text-white" : "text-slate-950"}`}>{value}</p>
      {helper ? <p className="mt-1 text-sm text-slate-500">{helper}</p> : null}
    </div>
  );
}

function FormPanel({ title, eyebrow, description, children }: { title: string; eyebrow: string; description: string; children: ReactNode }) {
  return (
    <div className="rounded-[1.75rem] bg-white p-5 shadow-xl shadow-slate-200/70 ring-1 ring-slate-200 sm:p-6">
      <p className="text-sm font-semibold uppercase tracking-wide text-amber-600">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
      <div className="mt-5">{children}</div>
    </div>
  );
}
