import { useEffect, useEffectEvent, useState } from "react";
import z, { ZodType, toJSONSchema, type ZodJSONSchema } from "zod";

type Execute<I, O> = (
  input: I,
  ctx: { signal?: AbortSignal },
) => O | Promise<O>;

type ToolDef<I extends Record<string, unknown>, O> = {
  name: string;
  description: string;
  inputSchema: ZodType<I>;
  // Required here on purpose: Chrome 160+ reports a missing outputSchema as `null`,
  // and agents that forward it (e.g. the Model Context Tool Inspector → Gemini
  // `responseJsonSchema`) then fail every prompt with "schema at top-level must be
  // a boolean or an object".
  outputSchema: ZodType<O>;
  execute: Execute<I, O>;
  // When false the tool is not registered (or is unregistered). Defaults to true.
  enabled?: boolean;
};

// Minimal typing for the WebMCP API (not in lib.dom yet).
type ModelContext = {
  registerTool(
    tool: {
      name: string;
      description: string;
      inputSchema: ZodJSONSchema;
      outputSchema?: ZodJSONSchema;
      execute: (input: unknown, ctx: { signal?: AbortSignal }) => unknown;
    },
    options?: { signal?: AbortSignal },
  ): Promise<void> | void;
};

// Chrome 152+ exposes document.modelContext; 150-151 still had navigator.modelContext.
// Returns undefined when WebMCP is not enabled in this browser.
function getModelContext(): ModelContext | undefined {
  return (
    (document as Document & { modelContext?: ModelContext }).modelContext ??
    (navigator as Navigator & { modelContext?: ModelContext }).modelContext
  );
}

function useRegisterTool<I extends Record<string, unknown>, O>(
  tool: ToolDef<I, O>,
) {
  const { name, description, inputSchema, outputSchema, enabled = true } = tool;
  // WebMCP wants JSON Schema, not Zod objects. Serialize them so an inline
  // z.object(...) (a new object every render) doesn't re-register the tool each render.
  const inputJson = JSON.stringify(toJSONSchema(inputSchema));
  const outputJson = JSON.stringify(toJSONSchema(outputSchema));

  // Always calls the latest execute/inputSchema, so `todos` is never stale.
  const onExecute = useEffectEvent(
    (input: unknown, ctx: { signal?: AbortSignal }) =>
      tool.execute(inputSchema.parse(input), ctx),
  );

  useEffect(() => {
    if (!enabled) return;
    const modelContext = getModelContext();
    if (!modelContext) {
      console.warn(`WebMCP is not available; tool "${name}" not registered.`);
      return;
    }

    const ac = new AbortController();
    Promise.resolve(
      modelContext.registerTool(
        {
          name,
          description,
          inputSchema: JSON.parse(inputJson),
          outputSchema: JSON.parse(outputJson),
          execute: (input, ctx) => onExecute(input, ctx),
        },
        { signal: ac.signal },
      ),
    ).catch((err) => {
      if (!ac.signal.aborted)
        console.error(`registerTool("${name}") failed:`, err);
    });

    return () => ac.abort();
  }, [name, description, inputJson, outputJson, enabled]);
}

const todoSchema = z.object({
  id: z.string(),
  status: z.enum(["pending", "done"]),
  createdAt: z.number().describe("Unix time in milliseconds"),
  text: z.string(),
});

type Todo = z.infer<typeof todoSchema>;

const initialTodos: Todo[] = [
  {
    id: crypto.randomUUID(),
    text: "Buy milk",
    createdAt: Date.now(),
    status: "pending",
  },
  {
    id: crypto.randomUUID(),
    text: "Walk the dog",
    createdAt: Date.now(),
    status: "pending",
  },
];

const addTodoSchema = z.object({
  text: z.string().min(1).max(100),
});

function addTodo(input: z.infer<typeof addTodoSchema>) {
  const todo: Todo = {
    id: crypto.randomUUID(),
    status: "pending",
    text: input.text,
    createdAt: Date.now(),
  };
  console.log("Adding todo:", todo);
  return todo;
}

const deleteTodoSchema = z.object({
  id: z.string().min(1),
});

const setTodoStatusSchema = z.object({
  id: z.string().min(1),
  status: todoSchema.shape.status,
});

// Tool outputs are objects (as in MCP's structured content), not bare arrays.
const getTodosOutputSchema = z.object({
  todos: z.array(todoSchema),
});

export function Todos({ canEdit }: { canEdit: boolean }) {
  const [todos, setTodos] = useState<Todo[]>(initialTodos);

  // Shared by the UI and the tools, so both paths behave identically.
  const add = (text: string) => {
    const todo = addTodo({ text });
    setTodos((prev) => [...prev, todo]);
    return todo;
  };

  const getTodo = (id: string) => {
    const todo = todos.find((t) => t.id === id);
    if (!todo) throw new Error(`No todo with id "${id}".`);
    return todo;
  };

  const remove = (id: string) => {
    const todo = getTodo(id);
    setTodos((prev) => prev.filter((t) => t.id !== id));
    return todo;
  };

  const setStatus = (id: string, status: Todo["status"]) => {
    const updated = { ...getTodo(id), status };
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    return updated;
  };

  useRegisterTool({
    name: "getTodos",
    description:
      "Returns the list of todos, each with its id, text, status and createdAt.",
    inputSchema: z.object({}),
    outputSchema: getTodosOutputSchema,
    execute: () => ({ todos }),
  });

  useRegisterTool({
    name: "addTodo",
    description:
      "Creates a new pending todo with the given text anDocumentd returns it.",
    inputSchema: addTodoSchema,
    outputSchema: todoSchema,
    execute: ({ text }) => add(text),
    enabled: canEdit,
  });

  useRegisterTool({
    name: "deleteTodo",
    description:
      "Deletes the todo with the given id and returns the deleted todo. Call getTodos first to find the id.",
    inputSchema: deleteTodoSchema,
    outputSchema: todoSchema,
    execute: ({ id }) => remove(id),
    enabled: canEdit,
  });

  useRegisterTool({
    name: "setTodoStatus",
    description:
      'Marks the todo with the given id as "done" or "pending" and returns the updated todo. Call getTodos first to find the id.',
    inputSchema: setTodoStatusSchema,
    outputSchema: todoSchema,
    execute: ({ id, status }) => setStatus(id, status),
    enabled: canEdit,
  });

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-1">
        {todos.map((t) => (
          <li
            className="border border-border px-3 py-1.5 flex justify-between items-center"
            key={t.id}
          >
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="accent-primary"
                checked={t.status === "done"}
                disabled={!canEdit}
                onChange={(e) =>
                  setStatus(t.id, e.target.checked ? "done" : "pending")
                }
              />
              <span
                className={
                  t.status === "done"
                    ? "line-through text-muted-foreground"
                    : ""
                }
              >
                {t.text}
              </span>
            </label>
            <span className="ml-auto text-muted-foreground">
              {new Date(t.createdAt).toLocaleString()}
            </span>
            {canEdit && (
              <button
                type="button"
                className="ml-3 px-2 cursor-pointer text-muted-foreground hover:text-red-600"
                aria-label={`Delete "${t.text}"`}
                onClick={() => remove(t.id)}
              >
                ✕
              </button>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <form
          className="flex gap-2"
          action={(fd) => {
            add(String(fd.get("text")));
          }}
        >
          <input
            className="px-4 py-2 rounded-md border border-border bg-foreground/5 text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
            name="text"
            required
          />
          <button className="cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md">
            Add
          </button>
        </form>
      )}
    </div>
  );
}

export default function App() {
  return (
    <main className="container mx-auto h-full p-6">
      <div className="bg-card text-card-foreground p-6 rounded-md">
        <h1 className="text-2xl font-bold text-primary">WebMCP</h1>
        <p className="text-muted-foreground mb-4">
          This page demonstrates the WebMCP API. You can inspect the registered
          tools in DevTools.
        </p>
        <Todos canEdit={true} />
      </div>
    </main>
  );
}
