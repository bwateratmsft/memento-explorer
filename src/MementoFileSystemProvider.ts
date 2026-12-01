// Copyright Brandon Waterloo. All rights reserved.
// Licensed under the MIT license.

import { detailedDiff } from 'deep-object-diff';
import * as vscode from 'vscode';
import { type InternalMemento, type MementoType, outputChannel } from './constants';
import type { IMementoExplorerExtension } from './IMementoExplorerExtension';

let hasShownOutput = false;

export class MementoFileSystemProvider implements vscode.FileSystemProvider {
    public async stat(uri: vscode.Uri): Promise<vscode.FileStat> {
        const memento = await getMemento(uri);

        return {
            type: vscode.FileType.File,
            ctime: 0,
            mtime: Date.now(),
            size: JSON.stringify(getMementoData(memento), undefined, 4).length,
        };
    }

    public async readFile(uri: vscode.Uri): Promise<Uint8Array> {
        const memento = await getMemento(uri);

        return objectToJsonUint8Array(getMementoData(memento));
    }

    public async writeFile(uri: vscode.Uri, content: Uint8Array, options: { create: boolean; overwrite: boolean; }): Promise<void> {
        const memento = await getMemento(uri);
        const oldValue = getMementoData(memento);
        const newValue = uint8ArrayJsonToObject(content);

        const diff = detailedDiff(oldValue, newValue);

        // Log some info on what we're about to do
        if (!hasShownOutput) {
            outputChannel.show();
            hasShownOutput = true;
        }
        outputChannel.appendLine(vscode.l10n.t(`>>>> Attempting updates to '{0}' '{1}' memento <<<<`, uri.authority, uri.path.replace(/^\//i, '')));
        outputChannel.appendLine(JSON.stringify(diff, undefinedToNull, 4));
        outputChannel.appendLine('');

        // Perform the updates
        for (const deletedKey of Object.keys(diff.deleted)) {
            await memento.update(deletedKey, undefined);
        }

        for (const addedKey of Object.keys(diff.added)) {
            await memento.update(addedKey, newValue[addedKey]);
        }

        for (const updatedKey of Object.keys(diff.updated)) {
            await memento.update(updatedKey, newValue[updatedKey]);
        }
    }

    //#region Methods not valid for `MementoFileSystemProvider`
    // The change emitter is not actually used
    private readonly changeEmitter: vscode.EventEmitter<vscode.FileChangeEvent[]> = new vscode.EventEmitter<vscode.FileChangeEvent[]>();
    public readonly onDidChangeFile: vscode.Event<vscode.FileChangeEvent[]> = this.changeEmitter.event;

    public watch(uri: vscode.Uri, options: { recursive: boolean; excludes: string[]; }): vscode.Disposable {
        throw new Error('Method not implemented.');
    }

    public readDirectory(uri: vscode.Uri): Promise<[string, vscode.FileType][]> {
        throw new Error('Method not implemented.');
    }

    public createDirectory(uri: vscode.Uri): Promise<void> {
        throw new Error('Method not implemented.');
    }

    public delete(uri: vscode.Uri, options: { recursive: boolean; }): Promise<void> {
        throw new Error('Method not implemented.');
    }

    public rename(oldUri: vscode.Uri, newUri: vscode.Uri, options: { overwrite: boolean; }): Promise<void> {
        throw new Error('Method not implemented.');
    }
    //#endregion Methods not valid for `MementoFileSystemProvider`
}

async function getMemento(uri: vscode.Uri): Promise<InternalMemento> {
    const extensionId = uri.authority;
    const type: MementoType = <MementoType>uri.path.replace(/^\//i, '');

    const extension = vscode.extensions.getExtension<IMementoExplorerExtension>(extensionId);
    if (!extension) {
        throw new Error(vscode.l10n.t(`Extension '{0}' could not be found`, extensionId));
    }

    if (!extension.isActive) {
        await extension.activate();
    }

    if (type === 'global') {
        if (extension.exports?.memento?.globalState) {
            return <InternalMemento>extension.exports.memento.globalState;
        }
    } else {
        if (extension.exports?.memento?.workspaceState) {
            return <InternalMemento>extension.exports.memento.workspaceState;
        }
    }

    throw new Error(vscode.l10n.t(`Extension '{0}' does not export Memento of type '{1}'`, extensionId, type));
}

function objectToJsonUint8Array(obj: object): Uint8Array {
    return Uint8Array.from(
        Buffer.from(
            JSON.stringify(obj, undefined, 4),
            'utf8'
        )
    );
}

function uint8ArrayJsonToObject(array: Uint8Array): Record<string, unknown> {
    const json = Buffer.from(array).toString('utf8');

    return JSON.parse(json) as Record<string, unknown>;
}

function getMementoData(memento: InternalMemento): Record<string, unknown> {
    return '_value' in memento ? memento._value : memento.f;
}

function undefinedToNull(k: string, v: unknown): unknown {
    return v === undefined ?
        null :
        v;
}
