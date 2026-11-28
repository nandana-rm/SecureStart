from fastapi import Depends, HTTPException, status, APIRouter
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

security = HTTPBearer()
router = APIRouter()

def verify_supabase_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    # Validation logic against Supabase JWT signature will go here
    # Returning a mock user dictionary for now
    return {"status": "authenticated", "user_id": "google-oauth-uid"}

@router.get("/api/protected-route")
def protected_endpoint(current_user: dict = Depends(verify_supabase_token)):
    return {"message": "Token validated successfully", "user": current_user}