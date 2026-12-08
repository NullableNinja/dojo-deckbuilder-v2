"""Run the shared fighter sprite exporter for the current roster wave."""

import importlib.util
from pathlib import Path
import sys

sys.dont_write_bytecode = True
wave = Path(__file__).resolve().parent
source = wave.parent / 'pass-2/export_fighter_batch.py'
spec = importlib.util.spec_from_file_location('fighter_batch', source)
batch = importlib.util.module_from_spec(spec)
spec.loader.exec_module(batch)
batch.PASS = wave
batch.main()
