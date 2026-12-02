import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { sanitizeServiceError } from '../lib/postgrest'
import {
  getDefaultMilestonesForWorkflow,
  type ProjectMilestone,
  type ProjectMilestoneInsert,
  type ProjectMilestoneUpdate,
  type ProjectTask,
  type ProjectTaskInsert,
  type ProjectTaskUpdate,
} from '../types/project'
import type { ProjectStaff } from '../types/profile'

export interface ServiceResult<T> {
  data: T | null
  error: string | null
}

function notConfigured<T>(fallback: T | null = null): ServiceResult<T> {
  return {
    data: fallback,
    error: 'Supabase is not configured. Add credentials to .env and restart.',
  }
}

// -----------------------------------------------------------
// Project Milestones
// -----------------------------------------------------------
export async function fetchProjectMilestones(projectId: string): Promise<ServiceResult<ProjectMilestone[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('project_milestones')
    .select('*')
    .eq('project_id', projectId)
    .order('sequence_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'load project milestones', 'ProjectWorkService') }
  }
  return { data: (data as ProjectMilestone[]) || [], error: null }
}

export async function createMilestone(
  payload: ProjectMilestoneInsert
): Promise<ServiceResult<ProjectMilestone>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('project_milestones')
    .insert({ ...payload, user_id: user.id })
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'create milestone', 'ProjectWorkService') }
  }
  return { data: data as ProjectMilestone, error: null }
}

export async function updateMilestone(
  id: string,
  updates: ProjectMilestoneUpdate
): Promise<ServiceResult<ProjectMilestone>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('project_milestones')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'update milestone', 'ProjectWorkService') }
  }
  return { data: data as ProjectMilestone, error: null }
}

export async function deleteMilestone(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { error } = await supabase.from('project_milestones').delete().eq('id', id)
  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'delete milestone', 'ProjectWorkService') }
  }
  return { data: null, error: null }
}

export async function seedWorkflowMilestones(
  projectId: string,
  workflow?: string | null
): Promise<ServiceResult<number>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(0)

  const { data: rpcCount, error: rpcError } = await supabase.rpc('seed_default_project_milestones', {
    p_project_id: projectId,
    p_workflow: workflow || 'turnkey',
  })

  if (!rpcError && rpcCount !== null) {
    return { data: Number(rpcCount), error: null }
  }

  // Fallback client insert if RPC missing
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const templates = getDefaultMilestonesForWorkflow(workflow)
  const rows = templates.map((t) => ({
    user_id: user.id,
    project_id: projectId,
    title: t.title,
    sequence_order: t.sequence_order,
    payment_percentage: t.payment_percentage,
    status: 'Pending',
  }))

  const { error } = await supabase.from('project_milestones').insert(rows)
  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'generate workflow milestones', 'ProjectWorkService') }
  }
  return { data: rows.length, error: null }
}

// -----------------------------------------------------------
// Project Tasks
// -----------------------------------------------------------
export async function fetchProjectTasks(projectId: string): Promise<ServiceResult<ProjectTask[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('project_tasks')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'load project tasks', 'ProjectWorkService') }
  }
  return { data: (data as ProjectTask[]) || [], error: null }
}

export async function createTask(payload: ProjectTaskInsert): Promise<ServiceResult<ProjectTask>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('project_tasks')
    .insert({ ...payload, user_id: user.id })
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'create task', 'ProjectWorkService') }
  }
  return { data: data as ProjectTask, error: null }
}

export async function updateTask(
  id: string,
  updates: ProjectTaskUpdate
): Promise<ServiceResult<ProjectTask>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('project_tasks')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'update task', 'ProjectWorkService') }
  }
  return { data: data as ProjectTask, error: null }
}

export async function deleteTask(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { error } = await supabase.from('project_tasks').delete().eq('id', id)
  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'delete task', 'ProjectWorkService') }
  }
  return { data: null, error: null }
}

// -----------------------------------------------------------
// Project Staff Allocations
// -----------------------------------------------------------
export async function fetchProjectStaff(projectId: string): Promise<ServiceResult<ProjectStaff[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('project_staff')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: true })

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'load project staff', 'ProjectWorkService') }
  }
  return { data: (data as ProjectStaff[]) || [], error: null }
}

export async function allocateProjectStaff(params: {
  project_id: string
  user_id: string
  allocated_role: string
}): Promise<ServiceResult<ProjectStaff>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('project_staff')
    .upsert(
      {
        project_id: params.project_id,
        user_id: params.user_id,
        allocated_role: params.allocated_role,
        assigned_by: user.id,
        is_active: true,
      },
      { onConflict: 'project_id,user_id' }
    )
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'allocate project staff', 'ProjectWorkService') }
  }
  return { data: data as ProjectStaff, error: null }
}

export async function removeProjectStaff(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { error } = await supabase.from('project_staff').delete().eq('id', id)
  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'remove project staff', 'ProjectWorkService') }
  }
  return { data: null, error: null }
}
