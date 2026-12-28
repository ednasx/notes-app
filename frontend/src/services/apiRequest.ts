// Shared helper: handles method, auth header, optional body, and errors
export async function request(
    method: string,
    path: string,
    accessToken: string,
    body?: unknown
) {
    const response = await fetch(path, {
        method,
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
        },
        body: body ? JSON.stringify(body) : undefined
    })

    if (!response.ok) {
        const errorData = await response.json().catch(() => null)
        const message = errorData?.error ?? errorData?.message ?? "Something went wrong. Please try again."
        throw new Error(message)
    }

    return response.json()
}