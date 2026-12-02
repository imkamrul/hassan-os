import { useState } from 'react'
import { Plus, Trash2, Calendar, User, Flag, X, AlertCircle, CheckSquare } from 'lucide-react'
import {
  TASK_STATUSES,
  TASK_PRIORITIES,
  type ProjectMilestone,
  type ProjectTask,
  type TaskPriority,
  type TaskStatus,
} from '../types/project'
import { ROLE_LABELS, type Profile } from '../types/profile'
import { createTask, updateTask, deleteTask } from '../services/projectWorkService'

interface ProjectTaskBoardProps {
  projectId: string
  tasks: ProjectTask[]
  milestones: ProjectMilestone[]
  teamDirectory: Profile[]
  onReload: () => Promise<void> | void
}

function priorityStyle(priority: TaskPriority): string {
  switch (priority) {
    case 'Urgent':
      return 'bg-red-100 text-red-800'
    case 'High':
      return 'bg-orange-100 text-orange-800'
    case 'Medium':
      return 'bg-blue-100 text-blue-800'
    default:
      return 'bg-gray-100 text-gray-700'
  }
}

function columnHeaderStyle(status: TaskStatus): string {
  switch (status) {
    case 'Done':
      return 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
    case 'Review':
      return 'border-violet-200 bg-violet-50/70 text-violet-900'
    case 'In Progress':
      return 'border-blue-200 bg-blue-50/70 text-blue-900'
    default:
      return 'border-gray-200 bg-gray-50 text-gray-900'
  }
}

export function ProjectTaskBoard({
  projectId,
  tasks,
  milestones,
  teamDirectory,
  onReload,
}: ProjectTaskBoardProps) {
  const [showModal, setShowModal] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [milestoneId, setMilestoneId] = useState('')
  const [assignedTo, setAssignedTo] = useState('')
  const [priority, setPriority] = useState<TaskPriority>('Medium')
  const [dueDate, setDueDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const doneCount = tasks.filter((t) => t.status === 'Done').length
  const openCount = tasks.length - doneCount

  function getStaffName(userId: string | null): string {
    if (!userId) return 'Unassigned'
    const member = teamDirectory.find((u) => u.id === userId)
    return member ? member.full_name : 'Assigned Staff'
  }

  function getMilestoneTitle(id: string | null): string | null {
    if (!id) return null
    return milestones.find((m) => m.id === id)?.title ?? null
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) {
      setActionError('Task title is required.')
      return
    }
    setBusy(true)
    setActionError(null)
    const { error } = await createTask({
      project_id: projectId,
      milestone_id: milestoneId || null,
      title: title.trim(),
      description: description.trim() || null,
      assigned_to: assignedTo || null,
      priority,
      status: 'To Do',
      due_date: dueDate || null,
    })
    setBusy(false)
    if (error) {
      setActionError(error)
      return
    }
    setTitle('')
    setDescription('')
    setMilestoneId('')
    setAssignedTo('')
    setPriority('Medium')
    setDueDate('')
    setShowModal(false)
    await onReload()
  }

  async function handleMoveTask(taskId: string, nextStatus: TaskStatus) {
    setBusy(true)
    setActionError(null)
    const { error } = await updateTask(taskId, { status: nextStatus })
    setBusy(false)
    if (error) {
      setActionError(error)
      return
    }
    await onReload()
  }

  async function handleDeleteTask(taskId: string) {
    setBusy(true)
    setActionError(null)
    const { error } = await deleteTask(taskId)
    setBusy(false)
    if (error) {
      setActionError(error)
      return
    }
    await onReload()
  }

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
            <CheckSquare className="h-5 w-5 text-primary-700" />
            Site & Engineering Task Board
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {openCount} open · {doneCount} completed across project phases
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setActionError(null)
            setShowModal(true)
          }}
          className="px-3.5 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Add Task
        </button>
      </div>

      {actionError && !showModal && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* 4-Column Kanban Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {TASK_STATUSES.map((statusCol) => {
          const columnTasks = tasks.filter((t) => t.status === statusCol)
          return (
            <div
              key={statusCol}
              className="bg-white rounded-xl border border-gray-200 flex flex-col min-h-[260px]"
            >
              <div className={`px-4 py-3 border-b rounded-t-xl flex items-center justify-between ${columnHeaderStyle(statusCol)}`}>
                <span className="text-xs font-bold uppercase tracking-wider">{statusCol}</span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white/80">
                  {columnTasks.length}
                </span>
              </div>

              <div className="p-3 space-y-3 flex-1 bg-gray-50/40 rounded-b-xl">
                {columnTasks.length === 0 ? (
                  <div className="h-24 flex items-center justify-center text-xs text-gray-400 border border-dashed border-gray-200 rounded-lg">
                    No tasks
                  </div>
                ) : (
                  columnTasks.map((task) => {
                    const mTitle = getMilestoneTitle(task.milestone_id)
                    return (
                      <div
                        key={task.id}
                        className="bg-white rounded-lg border border-gray-200 p-3 shadow-2xs space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 ${priorityStyle(task.priority)}`}>
                            <Flag className="h-2.5 w-2.5" />
                            {task.priority}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task.id)}
                            disabled={busy}
                            title="Delete task"
                            className="text-gray-400 hover:text-red-600 p-0.5 rounded transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div>
                          <h4 className="text-sm font-semibold text-gray-900 leading-snug">
                            {task.title}
                          </h4>
                          {task.description && (
                            <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                              {task.description}
                            </p>
                          )}
                        </div>

                        {mTitle && (
                          <div className="text-[11px] font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded truncate">
                            Phase: {mTitle}
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1 border-t border-gray-100">
                          <span className="inline-flex items-center gap-1 truncate max-w-[130px]">
                            <User className="h-3 w-3 shrink-0" />
                            {getStaffName(task.assigned_to)}
                          </span>
                          {task.due_date && (
                            <span className="inline-flex items-center gap-1 shrink-0">
                              <Calendar className="h-3 w-3" />
                              {new Date(task.due_date).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                              })}
                            </span>
                          )}
                        </div>

                        <select
                          value={task.status}
                          disabled={busy}
                          onChange={(e) => handleMoveTask(task.id, e.target.value as TaskStatus)}
                          aria-label={`Move ${task.title}`}
                          className="w-full text-xs font-medium rounded border border-gray-200 bg-gray-50 px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary-950"
                        >
                          {TASK_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              Status: {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Create Task Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
              <h3 className="text-base font-bold text-gray-900">Create Project Task</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="p-5 space-y-4">
              {actionError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Task Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Check bar bending schedule for first floor slab"
                  className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Site instructions or inspection checklist..."
                  className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Assign To Staff
                </label>
                <select
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                >
                  <option value="">Unassigned</option>
                  {teamDirectory.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.full_name} ({member.designation || ROLE_LABELS[member.role] || member.role})
                    </option>
                  ))}
                </select>
              </div>

              {milestones.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Linked Milestone
                  </label>
                  <select
                    value={milestoneId}
                    onChange={(e) => setMilestoneId(e.target.value)}
                    className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                  >
                    <option value="">General project task</option>
                    {milestones.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.sequence_order}. {m.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-sm font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 disabled:opacity-50"
                >
                  {busy ? 'Creating...' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
