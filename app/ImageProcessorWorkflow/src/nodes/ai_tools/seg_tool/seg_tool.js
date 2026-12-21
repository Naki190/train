var __awaiter =
  (this && this.__awaiter) ||
  function (thisArg, _arguments, P, generator) {
    function adopt(value) {
      return value instanceof P
        ? value
        : new P(function (resolve) {
            resolve(value);
          });
    }
    return new (P || (P = Promise))(function (resolve, reject) {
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
import { Node, calculateHeight } from "../../node";
import { App } from "../../../app";
import {
  convert_mat_to_base64,
  open_tool_sync,
  predict_tool_sync,
  get_tools_sync,
} from "../../../functions";

export class SegTool extends Node {
  constructor(attributes, options) {
    super(attributes, options);
    this.on("change", (el, options) => {
      if (!options.inspector && !options.commandManager) return;

      if (
        options.propertyPath === "properties/segtoolid" ||
        options.propertyPath === "properties/load_minarea"
      ) {
        App.processor.process(this.id);
      }
    });
  }

  defaults() {
    const defaults = super.defaults();
    return util.defaultsDeep(
      {
        type: "processor.SegTool",
        name: "Seg Tool",
        group: "seg_tools",
        size: {
          width: 200,
          height: calculateHeight(4),
        },
        properties: {
          load_minarea: 1000,
        },
        inputSettings: [
          {
            name: "Image",
            type: "image",
            property: "image",
          },
        ],
        outputSettings: [
          {
            name: "Image",
            type: "image",
            property: "image",
          },
          {
            name: "SegToolOutput",
            type: "string",
          },
          {
            name: "SegToolID",
            type: "string",
          },
          {
            name: "ExportData",
            type: "boolean",
            defaultValue: true,
          },
        ],
      },
      defaults
    );
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const { image, segtoolid, load_minarea } = this.properties;
      this.properties.segtooloutput = "";
      let export_data = true;
      
      if (!segtoolid || segtoolid === "") {
        export_data = false;
      }
      if (!image || !segtoolid || segtoolid === "" || isNaN(load_minarea)) {
        return [null, null, segtoolid, export_data];
      }

      try {
        if (!open_tool_sync(segtoolid)) {
          return [null, null, segtoolid, export_data];
        }
        let base64_image = convert_mat_to_base64(image);
        const data = {
          min_area: load_minarea,
        };
        const output_tool = predict_tool_sync(segtoolid, base64_image, data);
        this.properties.segtooloutput = output_tool;
        return [image, output_tool, segtoolid, export_data];
      } catch (error) {
        console.error("error", error);
        return [null, null, segtoolid, export_data];
      }
    });
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig();
    let models = get_tools_sync("Seg Tool");
    this.action();
    return util.defaultsDeep(
      {
        groups: {
          segtool: { label: "SegTool", index: 5 },
        },
        inputs: {
          properties: {
            segtoolid: {
              type: "select-box",
              label: "SegToolID",
              width: "204",
              options: models.map((model) => ({ content: model })),
              group: "SegTool",
            },
            load_minarea: {
              type: "number",
              label: "Min Area",
              group: "Conditions",
              defaultValue: 1000,
              attrs: {
                ".number": {
                  min: 0,
                },
              },
            },
            segtooloutput: {
              type: "text",
              label: "SegToolOutput",
              group: "SegToolOutput",
              attrs: {
                ".text": {
                  disabled: !0,
                },
              },
            },
          },
        },
      },
      nodeConfig
    );
  }

  getFileAttributes() {
    return super
      .getFileAttributes()
      .concat(["properties/segtoolid", "properties/load_minarea"]);
  }
}
