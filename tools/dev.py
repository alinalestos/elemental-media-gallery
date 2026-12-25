#!/usr/bin/env python3
"""Helpers for media-gallery.html.  Usage: python tools/dev.py outline | check [path]"""
import re, subprocess, sys, tempfile, os

path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'media-gallery.html')
src = open(path, encoding='utf-8').read()
lines = src.split('\n')

def script():
    m = re.search(r'<script>(.*)</script>', src, re.S)
    return m.group(1) if m else ''

def outline():
    pat = re.compile(r'^(async function \w+|function \w+|/\* .+? \*/|const \w+=|let \w+|<style>|</style>|<header|<main|<div id="viewer"|<script>)')
    for i, l in enumerate(lines, 1):
        m = pat.match(l)
        if m:
            print(f'{i:4d}  {l[:100]}')

def check():
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
        f.write(script())
    r = subprocess.run(['node', '--check', f.name], capture_output=True, text=True)
    os.unlink(f.name)
    print('syntax ok' if r.returncode == 0 else r.stderr)
    sys.exit(r.returncode)

cmd = sys.argv[1] if len(sys.argv) > 1 else ''
{'outline': outline, 'check': check}.get(cmd, lambda: print(__doc__))()
