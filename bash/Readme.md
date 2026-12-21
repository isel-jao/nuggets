# Bash Fundamentals

## Script Header

```bash
#!/usr/bin/env bash
set -euo pipefail  # exit on error, unset vars, and pipe failures
```

## Positional Parameters (Arguments)

- `$1` - The first argument passed to the script
- `$2` - The second argument passed to the script
- `$3` - The third argument passed to the script
- ... and so on (use `${10}` for 10+)
- `$#` - The number of arguments passed to the script
- `"$@"` - All arguments as separate words (always quote it)
- `"$*"` - All arguments as a single string, joined by the first char of `IFS`
- `shift` - Drop `$1` and shift the rest left (`shift 2` drops two)

```bash
for arg in "$@"; do
    echo "arg: $arg"
done
```

## Special Parameters

- `$0` - The name of the script itself
- `$?` - Exit status of the last command
- `$$` - PID of the current shell
- `$!` - PID of the last background command

## Variables

```bash
name="Jao"          # no spaces around =
echo "$name"        # always quote expansions
echo "${name}_x"    # braces to delimit
readonly PI=3.14    # constant
export PATH="$HOME/bin:$PATH"  # make available to child processes
unset name
```

### Defaults & Parameter Expansion

| Syntax                  | Meaning                                  |
| ----------------------- | ---------------------------------------- |
| `${var:-default}`       | Use `default` if `var` is unset/empty    |
| `${var:=default}`       | Assign `default` if `var` is unset/empty |
| `${var:?msg}`           | Error with `msg` if `var` is unset/empty |
| `${#var}`               | Length                                   |
| `${var#prefix}`         | Remove shortest prefix match             |
| `${var##prefix}`        | Remove longest prefix match              |
| `${var%suffix}`         | Remove shortest suffix match             |
| `${var%%suffix}`        | Remove longest suffix match              |
| `${var/old/new}`        | Replace first match                      |
| `${var//old/new}`       | Replace all matches                      |
| `${var:offset:len}`     | Substring                                |
| `${var^^}` / `${var,,}` | Uppercase / lowercase                    |

```bash
file="archive.tar.gz"
echo "${file%.*}"   # archive.tar
echo "${file%%.*}"  # archive
echo "${file##*.}"  # gz
```

## Quoting

- `"double"` - expands `$vars`, `$(cmd)`, and `\` escapes
- `'single'` - literal, no expansion
- `$'...'` - ANSI-C escapes (`$'line1\nline2'`)

## Command Substitution & Arithmetic

```bash
today=$(date +%F)
count=$((3 + 4 * 2))
((count++))
echo $((10 / 3))    # 3 (integer only)
```

## Conditionals

```bash
if [[ condition ]]; then
    # ...
elif [[ other ]]; then
    # ...
else
    # ...
fi
```

### Test Operators (`[[ ]]`)

| Strings            | Numbers     | Files           |
| ------------------ | ----------- | --------------- |
| `==` equal         | `-eq` equal | `-e` exists     |
| `!=` not equal     | `-ne` ≠     | `-f` file       |
| `-z` empty         | `-lt` <     | `-d` dir        |
| `-n` not empty     | `-le` ≤     | `-r` readable   |
| `=~` regex match   | `-gt` >     | `-w` writable   |
| `<` `>` sort order | `-ge` ≥     | `-x` executable |

- Combine with `&&`, `||`, `!`
- Arithmetic comparison: `(( a > b ))`

```bash
[[ -f config.json ]] && echo "found" || echo "missing"
```

### case

```bash
case "$1" in
    start|run) echo "starting" ;;
    stop)      echo "stopping" ;;
    *)         echo "usage: $0 {start|stop}"; exit 1 ;;
esac
```

## Loops

```bash
for i in 1 2 3; do echo "$i"; done
for i in {1..10..2}; do echo "$i"; done   # 1 3 5 7 9
for ((i = 0; i < 5; i++)); do echo "$i"; done
for f in *.txt; do echo "$f"; done

while [[ $n -lt 5 ]]; do ((n++)); done
until [[ $n -ge 5 ]]; do ((n++)); done

# read a file line by line
while IFS= read -r line; do
    echo "$line"
done < file.txt
```

- `break` - exit the loop
- `continue` - skip to the next iteration

## Functions

There are three ways to define a function in Bash:

- Using parentheses only (POSIX, most portable)

```bash
function_name() {
    # code to be executed
}
```

- Using the function keyword (Bash/ksh only)

```bash
function function_name {
    # code to be executed
}
```

- Using the function keyword with parentheses (Bash only)

```bash
function function_name() {
    # code to be executed
}
```

### Arguments, Locals & Return Values

- Inside a function, `$1`, `$2`, `$@`, `$#` refer to the **function's** arguments
- `local` scopes a variable to the function
- `return N` sets the exit status (0–255), not a value
- To "return" data, `echo` it and capture it with `$(...)`

```bash
greet() {
    local name="${1:-world}"
    echo "Hello, $name"
}

msg=$(greet "Jao")
echo "$msg"   # Hello, Jao

is_even() {
    (( $1 % 2 == 0 ))   # exit status is the result
}

if is_even 4; then echo "even"; fi
```

## Arrays

```bash
arr=(apple banana cherry)
echo "${arr[0]}"       # apple
echo "${arr[@]}"       # all elements
echo "${#arr[@]}"      # length
arr+=(date)            # append
for item in "${arr[@]}"; do echo "$item"; done

# associative (Bash 4+)
declare -A user=([name]=Jao [role]=dev)
echo "${user[name]}"
for key in "${!user[@]}"; do echo "$key=${user[$key]}"; done
```

## Input / Output & Redirection

```bash
read -rp "Name: " name   # prompt for input
cmd > out.txt      # stdout to file (overwrite)
cmd >> out.txt     # stdout to file (append)
cmd 2> err.txt     # stderr to file
cmd &> all.txt     # stdout + stderr
cmd 2>&1           # stderr to stdout
cmd < in.txt       # stdin from file
cmd1 | cmd2        # pipe
cmd > /dev/null    # discard output

cat <<EOF          # heredoc
Hello, $name
EOF
```

## Exit Codes & Error Handling

- `0` = success, non-zero = failure
- `exit N` ends the script with status `N`
- `cmd1 && cmd2` runs `cmd2` only if `cmd1` succeeds
- `cmd1 || cmd2` runs `cmd2` only if `cmd1` fails

```bash
cleanup() { rm -f "$tmpfile"; }
trap cleanup EXIT          # run on script exit

tmpfile=$(mktemp)
command -v jq >/dev/null || { echo "jq required" >&2; exit 1; }
```

## Debugging

```bash
bash -n script.sh   # syntax check only
bash -x script.sh   # trace each command
set -x / set +x     # toggle tracing inside a script
```

Tip: run `shellcheck script.sh` to catch common bugs.
