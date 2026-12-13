from fastapi import APIRouter

api = APIRouter()

@api.get('/', tags=['home'])
async def home_req():
    return {
        "message": 'Helllo worlddd'
    }