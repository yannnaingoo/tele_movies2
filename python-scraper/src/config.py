from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Accept the current Supabase names first, then the legacy aliases.
    supabase_url: str = Field(
        validation_alias=AliasChoices("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL")
    )
    supabase_service_role_key: str = Field(
        validation_alias=AliasChoices("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY")
    )
    telegram_bot_token: str
    telegram_channel_id: str
    site_url: str
    scraper_trigger_token: str = ""
    # Used by standalone EPorner/RedTube API fetcher (Run scraper now).
    api_fetch_query: str = "asian"
    api_fetch_per_page: int = 30
    api_fetch_enabled: bool = True
    # When false (default), Telegram posts are left for the Next.js daily cron.
    telegram_post_on_scrape: bool = False


settings = Settings()
