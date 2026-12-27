"""Canh Mộ."""
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from kit import *

MOSS = material('moss', (0.03, 0.055, 0.03), (0.06, 0.09, 0.04), 0.92, bump='weave', scale=45, strength=0.35, edge=(0.2, 0.26, 0.14), edge_amt=0.6)
armor = [torso(LEATHER), cowl(MOSS), *hood(MOSS), *belt(LEATHER, IRON, 0.02)] + coat(MOSS, 30, 330, 0.24, 0.16, 0.022)
weapon = [shaft([(0, -0.02, -1.0), (0, 0, 1.08)], [0.022, 0.022], WOOD, seg=8, n=18)] + blade([(0, -0.1, 1.1), (0, 0.35, 1.25), (0, 0.8, 1.12), (0, 1.12, 0.72)], [(0, 0.02, 0.96), (0, 0.36, 1.09), (0, 0.74, 0.98), (0, 1.12, 0.71)], 0.045, STEEL)
finish_outfit(armor, weapon)
