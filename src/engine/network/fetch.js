async function fetcher(url, init = {}) {
    const response = await fetch(url, init)

    const isJson = response.headers.get('content-type')?.includes('application/json')
    const json = isJson ? await response.json() : null

    return {
        ok: response.ok,
        status: response.status,
        json,
        responseData: response
    }
}

export function fetchPost(url, json) {
    const init = { method: 'POST' }

    if (json) {
        init.headers = { 'Content-Type': 'application/json' }
        init.body = JSON.stringify(json)
    }

    return fetcher(url, init)
}
