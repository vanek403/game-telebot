from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    bot_token: str = ""
    admin_id: int = 0
    database_url: str = "sqlite:///./arcade.db"
    webapp_url: str = "http://localhost:8000"
    public_api_url: str = "http://localhost:8000"
    webhook_secret: str = ""
    pro_price_stars: int = 100
    premium_price_stars: int = 250
    pro_days: int = 30
    premium_days: int = 30
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)


settings = Settings()
