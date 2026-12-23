import os

DEFAULT_TAU = 0.20
DEFAULT_ALPHA = 0.40
DEFAULT_BETA = 0.30
DEFAULT_GAMMA = 0.30

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./cohleidoscope.db")
