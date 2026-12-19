"""FACODI independent exercise checks; no CS50 assignment solutions."""
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
import json
import math
import tempfile
import unittest

@dataclass
class Stock:
    _balance: int = 0
    def __post_init__(self):
        if type(self._balance) is not int or self._balance < 0:
            raise ValueError("invalid balance")
    @property
    def balance(self):
        return self._balance
    def change(self, amount):
        if type(amount) is not int or self.balance + amount < 0:
            raise ValueError("invalid operation")
        self._balance += amount
    def add(self, amount):
        if type(amount) is not int or amount < 0:
            raise ValueError("invalid addition")
        self.change(amount)
    def remove(self, amount):
        if type(amount) is not int or amount < 0:
            raise ValueError("invalid removal")
        self.change(-amount)

class Shape(ABC):
    @abstractmethod
    def area(self): ...
class Rectangle(Shape):
    def __init__(self, a, b):
        if not (a > 0 and b > 0): raise ValueError("dimensions")
        self.a, self.b = a, b
    def area(self): return self.a * self.b
class Circle(Shape):
    def __init__(self, r):
        if not r > 0: raise ValueError("radius")
        self.r = r
    def area(self): return math.pi * self.r ** 2

def validated(items):
    if not isinstance(items, dict): raise ValueError("expected object")
    result = {}
    for key, value in items.items():
        if not isinstance(key, str) or not key or not isinstance(value, dict) or set(value) != {"balance"}:
            raise ValueError("invalid item")
        result[key] = {"balance": Stock(value["balance"]).balance}
    return result

class Repository(ABC):
    @abstractmethod
    def load(self): ...
    @abstractmethod
    def save(self, data): ...
class Memory(Repository):
    def __init__(self): self.data = {}
    def load(self): return validated(self.data)
    def save(self, data): self.data = validated(data)
class JsonFile(Repository):
    def __init__(self, path): self.path = Path(path)
    def load(self):
        try:
            return validated(json.loads(self.path.read_text(encoding="utf-8")))
        except FileNotFoundError:
            return {} # explicit contract: a missing repository is empty
    def save(self, data):
        data = validated(data)
        # Reject malformed existing data rather than silently overwrite it.
        self.load()
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=self.path.parent, delete=False) as f:
            temporary = Path(f.name)
            json.dump(data, f)
        try:
            temporary.replace(self.path)
        finally:
            temporary.unlink(missing_ok=True)

class Application:
    def __init__(self, repo): self.repo = repo
    def add(self, key, amount):
        self._change(key, amount, "add")
    def remove(self, key, amount):
        self._change(key, amount, "remove")
    def _change(self, key, amount, method):
        items = self.repo.load()
        stock = Stock(items.get(key, {"balance": 0})["balance"])
        getattr(stock, method)(amount)
        items[key] = {"balance": stock.balance}
        self.repo.save(items)

class Tests(unittest.TestCase):
    def test_01_invariants(self):
        a,b = Stock(), Stock()
        a.add(3); a.remove(1)
        self.assertEqual((a.balance,b.balance),(2,0))
        for operation, amount in [(a.remove,3),(a.add,-1),(a.remove,-1),(a.add,True)]:
            with self.assertRaises(ValueError): operation(amount)
            self.assertEqual(a.balance,2)
        with self.assertRaises(ValueError): Stock(-1)
    def test_02_contracts(self):
        self.assertEqual(Rectangle(2,3).area(),6)
        self.assertAlmostEqual(Circle(1).area(),math.pi)
        self.assertEqual(sum(s.area() for s in [Rectangle(2,3),Circle(1)]), 6+math.pi)
        with self.assertRaises(TypeError): Shape()
        with self.assertRaises(ValueError): Rectangle(0,2)
        with self.assertRaises(ValueError): Circle(-1)
    def test_03_persistence(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/"items.json"; repo=JsonFile(path)
            self.assertEqual(repo.load(),{})
            items={"a":{"balance":3},"b":{"balance":0}}
            repo.save(items); self.assertEqual(repo.load(),items)
            for raw in ['', '{broken', '{"a":{}}', '{"a":{"balance":-1}}']:
                path.write_text(raw,encoding="utf-8")
                with self.assertRaises(ValueError): repo.load()
                with self.assertRaises(ValueError): repo.save(items)
                self.assertEqual(path.read_text(encoding="utf-8"),raw)
    def test_04_shared_repository_contract(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/"stock.json"
            for repo in [Memory(),JsonFile(path)]:
                with self.subTest(repo=type(repo).__name__):
                    app=Application(repo)
                    app.add("a",5); app.add("b",2); app.remove("a",3)
                    expected={"a":{"balance":2},"b":{"balance":2}}
                    self.assertEqual(repo.load(),expected)
                    with self.assertRaises(ValueError): app.remove("a",3)
                    self.assertEqual(repo.load(),expected)
            self.assertEqual(JsonFile(path).load(),expected)

if __name__ == "__main__": unittest.main(verbosity=2)
