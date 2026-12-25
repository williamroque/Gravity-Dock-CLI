import { BaseNode } from '@gravitydock/types';
import type { GravityDockAPI } from '@gravitydock/types';

declare global {
    interface Window {
        gravityDock: GravityDockAPI;
    }
}

class HelloNode extends BaseNode {
    readonly typeId = '__SLUG__:hello';
    readonly displayName = 'Hello __NAME__';
    readonly category = { name: '__NAME__', accent: 'sky-400' as const };
    readonly visible = false;
    readonly inputs = [{ name: 'Name', acceptsType: 'core:string' }];
    readonly outputs = [{ name: 'Greeting', outputType: 'core:string' }];
    readonly properties = [];

    async evaluate(inputs: Record<string, any>) {
        const who = inputs.Name ? String(inputs.Name) : 'world';
        return { Greeting: `Hello, ${who}!` };
    }
}

const nodes = [new HelloNode()];

window.gravityDock.registerNodes(nodes);
window.gravityDock.onEvaluateNode(async ({ typeId, inputs, properties }) => {
    const node = nodes.find((n) => n.typeId === typeId);
    if (!node) {
        throw new Error(`Unknown node type: ${typeId}`);
    }
    return node.evaluate(inputs, properties);
});
