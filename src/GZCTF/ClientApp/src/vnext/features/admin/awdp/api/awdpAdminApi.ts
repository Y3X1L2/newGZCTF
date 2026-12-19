import api, { AwdpServiceCreateModel } from '@Api'
import {
  flattenAwdpInstances,
  normalizeAwdpAttackLog,
  normalizeAwdpPatchSubmission,
  normalizeAwdpScore,
  normalizeAwdpService,
  normalizeAwdpStatus,
} from '../../../awdp/awdpDomain'

export type AwdpServiceWriteModel = AwdpServiceCreateModel

export const awdpAdminApi = {
  async status(gameId: number) {
    return normalizeAwdpStatus((await api.awdpAdmin.awdpAdminGetStatus(gameId)).data)
  },
  async services(gameId: number) {
    return (await api.awdpAdmin.awdpAdminGetServices(gameId)).data.map(normalizeAwdpService)
  },
  async runtime(gameId: number) {
    return flattenAwdpInstances((await api.awdpAdmin.awdpAdminGetInstances(gameId)).data)
  },
  async scoreboard(gameId: number) {
    return (await api.awdpAdmin.awdpAdminGetScoreboard(gameId)).data.map(normalizeAwdpScore)
  },
  async attacks(gameId: number, skip: number, count: number) {
    const response = await api.awdpAdmin.awdpAdminGetAttackLogs(gameId, { count, skip })
    const { data, total } = response.data
    return { rows: data.map((item, i) => normalizeAwdpAttackLog(item, skip + i)), total }
  },
  async patches(gameId: number, skip: number, count: number) {
    const response = await api.awdpAdmin.awdpAdminGetPatches(gameId, { count, skip })
    const { data, total } = response.data
    return { rows: data.map(normalizeAwdpPatchSubmission), total }
  },
  async createService(gameId: number, model: AwdpServiceWriteModel) {
    const response = await api.awdpAdmin.awdpAdminCreateService(gameId, model)
    return normalizeAwdpService(response.data)
  },
  async updateService(serviceId: number, model: AwdpServiceWriteModel) {
    const response = await api.awdpAdmin.awdpAdminUpdateService(serviceId, model)
    return normalizeAwdpService(response.data)
  },
  async deleteService(serviceId: number) {
    await api.awdpAdmin.awdpAdminDeleteService(serviceId)
  },
  async start(gameId: number) {
    await api.awdpAdmin.awdpAdminStartGame(gameId)
  },
  async stop(gameId: number) {
    await api.awdpAdmin.awdpAdminStopGame(gameId)
  },
  async resetInstance(instanceId: number) {
    const response = await api.awdpAdmin.awdpAdminResetInstance(instanceId)
    return response.data
  },
  async recoverInstance(instanceId: number) {
    const response = await api.awdpAdmin.awdpAdminRecoverInstance(instanceId)
    return response.data
  },
}
