## Installing dependencies

Run

```
npm ci
```

## Compiling

Run

```
node esbuild.mjs --watch
```

and

```
npx tsc -b --watch
```

To build the sources. Note that setting the `watch` flag means that compilation starts over once file changes have been detected.

Alternatively, inside of VSCode/Codium run the `watch` task by opening the command pallete, using the command `Tasks: Run Task` and selecting `watch`.

## Linking the editor project during development

Running

```
npm link
```

in the waterproof-editor repo will allow you to locally link the package. The package can then be used in waterproof-vscode (or any other project) after running

```
npm link @impermeable/waterproof-editor
```

there.
The last command should be run _after_ a possible run of `npm ci`.
Note that to use waterproof-editor in waterproof-vscode, waterproof-editor needs to be compiled.
It is useful to run the watch task for waterproof-editor, as described above.
Then, whenever a change occurs in waterproof-editor, that project is recompiled automatically.
In waterproof-vscode, the extension can be refreshed, for instance with `Ctrl+r` to see the effect of the changes.

## Using a WaterproofEditor in your own project

The impermeable team has used the Waterproof editor in three different projects:

- [waterproof-vscode](https://www.github.com/impermeable/waterproof-vscode):
- [aquarium](https://www.github.com/impermeable/aquarium): Online environment with the goal of showing people Waterproof without them having to install anything onto their local machine. Runs Rocq in a WebWorker and implements with the language server over a custom LSP client.
- [waterproof-javascript](https://www.github.com/impermeable/waterproof-javascript): Online environment that shows a different use case of the `waterproof-editor`. The code cells are configured to support JavaScript syntax and the input areas are colored based on the correctness of the JavaScript code entered within the code cells.

Extended documentation can be found in [`UsingWaterproofEditor.md`](./UsingWaterproofEditor.md).

## Release process

In order to make a release, do the following:

0. Login using `npm login`
1. Run `npm run build`
2. Run `npm pack`, checking that the tarball does not contain unneeded files.
3. Use `npm install path-to-pack.tgz` in `waterproof-vscode` and test the extension with the packaged version installed.
4. Run `npm publish --access public` to publish.
5. Tag the released commit and push the tag.
