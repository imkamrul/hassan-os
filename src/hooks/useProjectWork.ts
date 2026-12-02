import { useState, useEffect, useCallback } from 'react'
import type { ProjectMilestone, ProjectTask } from '../types/project'
import type { Profile, ProjectStaff } from '../types/profile'
import {
  fetchProjectMilestones,
  fetchProjectTasks,
  fetchProjectStaff,
} from '../services/projectWorkService'
import { fetchActiveStaffDirectory } from '../services/profileService'

export function useProjectWork(projectId: string | undefined) {
  const [milestones, setMilestones] = useState<ProjectMilestone[]>([])
  const [tasks, setTasks] = useState<ProjectTask[]>([])
  const [staffAllocations, setStaffAllocations] = useState<ProjectStaff[]>([])
  const [teamDirectory, setTeamDirectory] = useState<Profile[]>([])
  const [loading, setLoading] = useState(Boolean(projectId))
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!projectId) return
    setLoading(true)
    setError(null)
    const [mRes, tRes, sRes, dirRes] = await Promise.all([
      fetchProjectMilestones(projectId),
      fetchProjectTasks(projectId),
      fetchProjectStaff(projectId),
      fetchActiveStaffDirectory(),
    ])
    setMilestones(mRes.data ?? [])
    setTasks(tRes.data ?? [])
    setStaffAllocations(sRes.data ?? [])
    setTeamDirectory(dirRes.data ?? [])
    setError(mRes.error || tRes.error || sRes.error)
    setLoading(false)
  }, [projectId])

  useEffect(() => {
    if (!projectId) return
    let cancelled = false
    Promise.all([
      fetchProjectMilestones(projectId),
      fetchProjectTasks(projectId),
      fetchProjectStaff(projectId),
      fetchActiveStaffDirectory(),
    ]).then(([mRes, tRes, sRes, dirRes]) => {
      if (cancelled) return
      setMilestones(mRes.data ?? [])
      setTasks(tRes.data ?? [])
      setStaffAllocations(sRes.data ?? [])
      setTeamDirectory(dirRes.data ?? [])
      setError(mRes.error || tRes.error || sRes.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [projectId])

  return { milestones, tasks, staffAllocations, teamDirectory, loading, error, reload }
}

export function useActiveTeamDirectory() {
  const [staff, setStaff] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetchActiveStaffDirectory().then((res) => {
      if (cancelled) return
      setStaff(res.data ?? [])
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return { staff, loading }
}
