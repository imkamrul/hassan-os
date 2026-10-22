import { FolderKanban } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

export function ProjectsPage() {
  return (
    <>
      <PageHeader
        title="Projects"
        description="Track active construction and design projects from start to finish."
      />
      <div className="bg-white rounded-xl border border-gray-200">
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Your construction projects will be listed here. Track progress, milestones, and budgets for every job."
        />
      </div>
    </>
  )
}
