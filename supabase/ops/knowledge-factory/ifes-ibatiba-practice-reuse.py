"""Checks for transferable practice, not external coursework solutions."""
import sqlite3
import unittest
import numpy as np
from sklearn.datasets import load_iris
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

class ReuseTests(unittest.TestCase):
    def test_relational_integrity(self):
        with sqlite3.connect(":memory:") as db:
            db.execute("PRAGMA foreign_keys=ON")
            db.executescript("""
              CREATE TABLE students(id INTEGER PRIMARY KEY);
              CREATE TABLE courses(id INTEGER PRIMARY KEY);
              CREATE TABLE enrollments(student INTEGER REFERENCES students(id),
                course INTEGER REFERENCES courses(id), PRIMARY KEY(student,course));
              INSERT INTO students VALUES (1),(2);
              INSERT INTO courses VALUES (10),(20);
              INSERT INTO enrollments VALUES (1,10),(1,20),(2,10);
            """)
            for invalid in [(1,10),(3,10),(1,30)]:
                with self.assertRaises(sqlite3.IntegrityError):
                    db.execute("INSERT INTO enrollments VALUES(?,?)", invalid)
            result=db.execute("SELECT course,COUNT(*) FROM enrollments GROUP BY course ORDER BY course").fetchall()
            self.assertEqual(result,[(10,2),(20,1)])
    def test_iris_aggregations(self):
        data=load_iris()
        self.assertEqual(data.data.shape,(150,4))
        self.assertFalse(np.isnan(data.data).any())
        with sqlite3.connect(":memory:") as db:
            db.execute("CREATE TABLE iris(species INTEGER, petal REAL)")
            db.executemany("INSERT INTO iris VALUES(?,?)",
                [(int(y),float(x[2])) for x,y in zip(data.data,data.target)])
            rows=db.execute("SELECT species,COUNT(*),AVG(petal) FROM iris GROUP BY species ORDER BY species").fetchall()
        self.assertEqual([r[1] for r in rows],[50,50,50])
        self.assertTrue(np.allclose([r[2] for r in rows],
                                     [data.data[data.target==i,2].mean() for i in range(3)]))
        print("Iris:", rows)
    def test_iris_holdout(self):
        X,y=load_iris(return_X_y=True)
        xt,xv,yt,yv=train_test_split(X,y,test_size=.2,stratify=y,random_state=42)
        pipe=make_pipeline(StandardScaler(),LogisticRegression(max_iter=1000))
        scores=cross_val_score(pipe,xt,yt,cv=5)
        pipe.fit(xt,yt)
        pred=pipe.predict(xv)
        baseline=DummyClassifier(strategy="most_frequent").fit(xt,yt).predict(xv)
        cm=confusion_matrix(yv,pred)
        self.assertEqual((len(xt),len(xv)),(120,30))
        self.assertEqual(len(scores),5)
        self.assertEqual(cm.sum(),30)
        self.assertGreater(accuracy_score(yv,pred),accuracy_score(yv,baseline))
        print("CV mean:",scores.mean(), "test:",accuracy_score(yv,pred),"baseline:",accuracy_score(yv,baseline),"matrix:",cm.tolist())
    def test_case_arithmetic(self):
        # Fictional scenario; not the source study's underlying raw data.
        self.assertAlmostEqual(10 * 1.15,11.5)

if __name__ == "__main__":
    unittest.main(verbosity=2)
