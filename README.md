# SmartCalc — Modern Scientific Calculator

A responsive calculator built with HTML, CSS and vanilla JavaScript. It includes scientific functions, keyboard input, calculation history, memory controls, theme switching and persistent browser storage.

## Features

- Basic arithmetic and expression brackets
- Scientific functions: `sin`, `cos`, `tan`, `sqrt`, `log`, `ln`, powers, π and e
- Degree/radian angle modes
- Calculation preview and result formatting
- Calculation history (up to 40 entries), saved in local storage
- Memory controls: MC, MR, M+, M−
- Keyboard support and clipboard copy
- Dark/light themes
- Responsive layout and accessible labels
- Safe, restricted math parser (does not use `eval()`)

## Run locally

1. Download or clone this repository.
2. Open the `smartcalc` folder in VS Code.
3. Open `index.html` in your browser, or use the VS Code Live Server extension.
4. No build step or package installation is required.

## Keyboard shortcuts

Key                      Action 

0–9 and .              Enter numbers 
+ - * /                Arithmetic operators 
^                      Power 
(and )                 Brackets 
Enter                  Calculate 
Backspace              Delete last character 
 Esc                   Clear expression 
 %                     Percent 

## Project structure
Smart-calc
  Index.html
  styles.css
  app.js

rd feature requires browser clipboard permission and generally works on HTTPS or localhost.
- This is a learning project and is not intended for high-precision scientific or financial work.
