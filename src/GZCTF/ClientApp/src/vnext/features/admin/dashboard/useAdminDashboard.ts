import { useAdminImages } from '../images/useAdminImages'
import { useAdminInstances } from '../instances/useAdminInstances'
import { useAdminNodes } from '../nodes/useAdminNodes'
import { useNodeMetricHistory } from '../nodes/useNodeMetricHistory'
import { useDeploymentQueue } from '../queue/useDeploymentQueue'

export function useAdminDashboard() {
  const nodes = useAdminNodes()
  const history = useNodeMetricHistory()
  const images = useAdminImages()
  const queue = useDeploymentQueue({ page: 1, pageSize: 20, cursor: null })
  const instances = useAdminInstances(nodes.nodes, nodes.error, { status: 'active' })
  const refresh = () =>
    Promise.all([nodes.mutate(), history.mutate(), images.mutate(), queue.mutate(), instances.mutate()])

  return { nodes, history, images, queue, instances, refresh }
}
