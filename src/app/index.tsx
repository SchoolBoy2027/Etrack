
/**
 * File: index.tsx
 * Purpose: Main screen for ETrack.
 *
 * Displays the expense list with a title bar
 * containing Back and Add Expense buttons.
 */
import ExpenseForm from "@/components/ManageExpense/ExpenseForm";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import ExpenseDisplay from "@/components/ExpenseOutput/ExpenseDisplay";
//import { Timestamp } from "firebase/firestore";
import DBWrapper from "@/components/lib/DBWrapper";

import NotificationWrapper from "@/components/lib/NotificationWrapper";

const HomeScreen = () => {
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expenseMessage, setExpenseMessage] = useState<string>("");
  const [authorized, setAuthorized] = useState<boolean>(false);

  /**
   * 
   */
  useEffect(() => {
    NotificationWrapper.initialize();

    async function initializeNotifications() {
      const permission =
        await NotificationWrapper.requestPermissions();

      setAuthorized(permission);
    }

    initializeNotifications();
  }, []);

  /**
    * sendNote = async (msg: string)
    * @param msg 
    */
  const sendNote = async (msg: string): Promise<void> => {
    if (authorized) {
      await NotificationWrapper.sendLocal(
        "E-Track Notify",
        msg
      );
    }
  };
  /**
 * Clears the expense message 60 seconds after it changes.
 */
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    if (expenseMessage.length > 0) {
      timer = setTimeout(() => {
        setExpenseMessage("");
      }, 60000);
    }

    return () => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    };
  }, [expenseMessage]);

  const router = useRouter();

  useEffect(() => {
    const initialize = async () => {
      try {
        console.log(
          "Firebase Project:",
          process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID
        );

        /*            await DBWrapper.login(
                        "jrc9596@gmail.com",
                        "EtrackDB26"  
        
                        
                    );
                    */
        await DBWrapper.login(
          "john.r.cox-1@ou.edu",
          "Assign5"
        );

        const data = await DBWrapper.select("expense");
        setExpenses(data);

      } catch (error) {
        console.error("Initialization failed:", error);
      }
    };

    initialize();
  }, []);



  const handleBack = () => {
    console.log('back pressed');
    if (showExpenseForm) {
      setShowExpenseForm(false);

      return;
    }

    if (router.canGoBack()) {
      router.back();
    }
  };

  const [expenses, setExpenses] = useState<any[]>([]);

  const handleAddExpense = () => {
    setSelectedExpense(undefined);
    setShowExpenseForm(true);
  };


  const handleSubmitExpense = async (
    values: Record<string, string>
  ): Promise<void> => {

    const expenseValues = {
      description: values.description,
      amount: Number(values.amount),
      expense_date: values.expense_date,
      user_id: "TGUNlJW9CGJMnzq7vvsy"
    };

    try {
      if (selectedExpense) {
        await DBWrapper.update(
          "expense",
          expenseValues,
          { id: selectedExpense.id }
        );

        setExpenseMessage("Expense updated successfully.");
      } else {
        await DBWrapper.insert("expense", expenseValues);

        setExpenseMessage("Expense added successfully.");
      }

      const data = await DBWrapper.select("expense");

      setExpenses(data);
      setSelectedExpense(undefined);
      setShowExpenseForm(false);

    } catch (error) {
      console.error("Error saving expense:", error);
    }
  };
  /**
   * handleDeleteExpense 
   * @param expenseId 
   */
  const handleDeleteExpense = async (expenseId: string) => {
    try {
      await DBWrapper.delete("expense", { id: expenseId });

      setExpenses((currentExpenses) => {
        return currentExpenses.filter((expense) => {
          return expense.id !== expenseId;
        });
      });

      setSelectedExpense(undefined);
      setShowExpenseForm(false);
      setExpenseMessage("Expense deleted successfully.");

    } catch (error) {
      console.error("Error deleting expense:", error);
      setExpenseMessage("Error deleting expense.");
    }
  };

  const [selectedExpense, setSelectedExpense] =
    useState<(typeof expenses)[number] | undefined>(undefined);

  const handleCardPress = (expenseId: string) => {
    const expense = expenses.find((item) => {
      return item.id === expenseId;
    });

    console.log("Selected expense:", expense);

    if (expense) {
      setSelectedExpense(expense);
      setShowExpenseForm(true);
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.titleBar}>
          <Pressable onPress={handleBack}>
            <Text style={styles.buttonText}>Back</Text>
          </Pressable>

          <Text style={styles.title}>ETrack DB</Text>

          <Pressable onPress={handleAddExpense}>
            <Text style={styles.buttonText}>Add Expense</Text>
          </Pressable>
        </View>

        {showExpenseForm ? (
          <ExpenseForm expense={selectedExpense} onSubmit={handleSubmitExpense} onDelete={handleDeleteExpense} />
        ) : (
          <ExpenseDisplay expenses={expenses} onCardPress={handleCardPress} onDelete={handleDeleteExpense} message={expenseMessage} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1
  },

  titleBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 15,
    backgroundColor: "#333"
  },

  title: {
    color: "white",
    fontSize: 20,
    fontWeight: "bold"
  },

  buttonText: {
    color: "white",
    fontSize: 16
  }
});

export default HomeScreen;
