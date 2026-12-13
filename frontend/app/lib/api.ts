
export const makeReq = async (route: String | null) => {
    const res = await fetch(`/api/${route}`);

    if (!res.ok) {
        throw new Error(`Request failed with status ${res.status}`);
    }

    return await res.json();

}