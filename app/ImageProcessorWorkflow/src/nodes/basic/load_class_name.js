var __awaiter =
  (this && this.__awaiter) ||
  function(thisArg, _arguments, P, generator) {
    function adopt(value) {
      return value instanceof P
        ? value
        : new P(function(resolve) {
            resolve(value);
          });
    }
    return new (P || (P = Promise))(function(resolve, reject) {
      function fulfilled(value) {
        try {
          step(generator.next(value));
        } catch (e) {
          reject(e);
        }
      }
      function rejected(value) {
        try {
          step(generator["throw"](value));
        } catch (e) {
          reject(e);
        }
      }
      function step(result) {
        result.done
          ? resolve(result.value)
          : adopt(result.value).then(fulfilled, rejected);
      }
      step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
  };
import { util } from "@joint/plus";
import { Node, calculateHeight } from "../node";
import { App } from "../../app";
import { get_class_names_from_tool } from "../../functions";
export class LoadClassName extends Node {
  constructor(attributes, options) {
    super(attributes, options);

    this.on("change", (el, options) => {
      if (!options.inspector && !options.commandManager) return;
      if (
        options.propertyPath === "properties/load_classname" ||
        options.propertyPath === "properties/toolid"
      ) {
        App.processor.process(this.id);
      }
    });
  }

  defaults() {
    const defaults = super.defaults();
    return util.defaultsDeep(
      {
        type: "processor.LoadClassName",
        name: "Load Class Name",
        group: "basic",
        size: {
          width: 150,
          height: calculateHeight(1)
        },
        type: "processor.LoadClassName",
        properties: {},
        inputSettings: [
          {
            name: "ToolID",
            property: "toolid",
            type: "string"
          }
        ],
        outputSettings: [{ name: "ClassName", type: "string" }]
      },
      defaults
    );
  }

  action() {
    return __awaiter(this, void 0, void 0, function*() {
      const { load_classname } = this.properties;
      if (!load_classname) return [null];

      try {
        return [load_classname];
      } catch (error) {
        return [null];
      }
    });
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig();
    const toolid = this.properties.toolid;
    let class_names = [];
    if (toolid) {
      class_names = get_class_names_from_tool(toolid);
    }
    return util.defaultsDeep(
      {
        groups: {
          classname: { label: "ClassName", index: 5 }
        },
        inputs: {
          properties: {
            load_classname: {
              type: "select-box",
              label: "ClassName",
              width: "204",
              options: class_names.map(class_name => ({ content: class_name })),
              group: "classname"
            },
            toolid: {
              type: "text",
              label: "ToolID",
              width: "204",
              group: "toolid",
              attrs: {
                ".text": {
                  disabled: !0
                }
              }
            }
          }
        }
      },
      nodeConfig
    );
  }

  getFileAttributes() {
    return super.getFileAttributes().concat([
      "properties/load_classname",
      "properties/toolid"
    ]);
  }
}
