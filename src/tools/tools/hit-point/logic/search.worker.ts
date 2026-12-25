import { searchTempos, type Evaluation, type SearchParams } from './search'

export interface SearchRequest {
  id: number
  params: SearchParams
}

export interface SearchResponse {
  id: number
  results: Evaluation[]
}

self.onmessage = (e: MessageEvent<SearchRequest>) => {
  const res: SearchResponse = { id: e.data.id, results: searchTempos(e.data.params) }
  self.postMessage(res)
}
