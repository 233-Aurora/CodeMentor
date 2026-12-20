import unittest
from unittest.mock import MagicMock, patch
import db_mysql

class MySQLAdapterTest(unittest.TestCase):
    def test_query_parameters_and_result(self):
        connection = MagicMock()
        cursor = connection.cursor.return_value
        cursor.description = ("revision",)
        cursor.fetchone.return_value = {"revision": 4}
        cursor.rowcount = 1
        result = db_mysql.Queries(connection).execute(
            "SELECT revision FROM users WHERE id=?", ("example",))
        cursor.execute.assert_called_once_with(
            "SELECT revision FROM users WHERE id=%s", ("example",))
        self.assertEqual(result.fetchone()["revision"], 4)
        cursor.close.assert_called_once()

    def test_transaction_rolls_back(self):
        connection = MagicMock()
        with patch.object(db_mysql, "initialize"), patch.object(db_mysql, "engine") as engine:
            engine.return_value.raw_connection.return_value = connection
            with self.assertRaises(ValueError):
                with db_mysql.database():
                    raise ValueError("test")
        connection.rollback.assert_called_once()
        connection.close.assert_called_once()

if __name__ == "__main__":
    unittest.main()

