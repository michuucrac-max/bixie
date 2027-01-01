import test from "node:test";
import assert from "node:assert/strict";
import {
  buildChannelTemplateRows, buildRoleTemplateRows, countTemplateDeletionMarkers,
  isTemplateDeletionConfirmation, parseChannelTemplate, parseRoleTemplate
} from "../serverTemplateEditors.js";

const categoryA = {id:"12345678901234567",name:"Information"};
const categoryB = {id:"22345678901234567",name:"Community"};
const channelA = {id:"32345678901234567",name:"rules",type:0,parentId:categoryA.id,rawPosition:1};
const channelB = {id:"42345678901234567",name:"chat",type:0,parentId:categoryB.id,rawPosition:2};
const channelC = {id:"52345678901234567",name:"welcome",type:0,parentId:null,rawPosition:3};

test("channel template rows keep categories and their channels grouped", () => {
  assert.deepEqual(buildChannelTemplateRows([categoryA, categoryB],[channelC, channelB, channelA]),[
    "CATEGORY|12345678901234567|Information","CHANNEL|32345678901234567|rules",
    "CATEGORY|22345678901234567|Community","CHANNEL|42345678901234567|chat",
    "CHANNEL|52345678901234567|welcome"
  ]);
});

test("channel template edits category and channel names while preserving IDs", () => {
  const result=parseChannelTemplate("CATEGORY|12345678901234567|Guides\nCHANNEL|32345678901234567|server-rules",
    {categories:[categoryA],channels:[channelA]});
  assert.deepEqual(result.categoryChanges,[{id:categoryA.id,oldName:"Information",newName:"Guides"}]);
  assert.deepEqual(result.channelChanges,[{
    id:channelA.id,oldName:"rules",newName:"server-rules",type:0,parentId:categoryA.id,action:"rename"
  }]);
});

test("channel template supports explicit channel deletion but never category deletion", () => {
  const result=parseChannelTemplate("CATEGORY|12345678901234567|Information\nCHANNEL|32345678901234567|DELETE",
    {categories:[categoryA],channels:[channelA]});
  assert.equal(result.channelChanges[0].action,"delete");
  assert.throws(()=>parseChannelTemplate("CATEGORY|12345678901234567|DELETE\nCHANNEL|32345678901234567|rules",
    {categories:[categoryA],channels:[channelA]}),/categorías solo se pueden renombrar/i);
});

test("channel template rejects missing, foreign and duplicate resources", () => {
  assert.throws(()=>parseChannelTemplate("CATEGORY|12345678901234567|Guides",{categories:[categoryA],channels:[channelA]}),/no coincide/i);
  assert.throws(()=>parseChannelTemplate("CATEGORY|12345678901234567|Guides\nCHANNEL|99999999999999999|name",
    {categories:[categoryA],channels:[channelA]}),/desconocido/i);
  assert.throws(()=>parseChannelTemplate("CATEGORY|12345678901234567|Guides\nCHANNEL|32345678901234567|a\nCHANNEL|32345678901234567|b",
    {categories:[categoryA],channels:[channelA]}),/repetido/i);
});

test("role templates support renaming and explicit deletion while retaining IDs", () => {
  const roles=[{index:1,id:"62345678901234567",name:"Member"},{index:2,id:"72345678901234567",name:"Event"}];
  assert.deepEqual(buildRoleTemplateRows(roles),["ROLE|1|Member","ROLE|2|Event"]);
  assert.deepEqual(parseRoleTemplate("ROLE|1|Community\nROLE|2|DELETE",{roles}),[
    {index:1,id:roles[0].id,oldName:"Member",newName:"Community",action:"rename"},
    {index:2,id:roles[1].id,oldName:"Event",newName:"DELETE",action:"delete"}
  ]);
});

test("role template rejects partial or duplicated index lists", () => {
  const session={roles:[{index:1,id:"62345678901234567",name:"Member"},{index:2,id:"72345678901234567",name:"Event"}]};
  assert.throws(()=>parseRoleTemplate("ROLE|1|Changed",session),/no coincide/i);
  assert.throws(()=>parseRoleTemplate("ROLE|1|A\nROLE|1|B",session),/repetido/i);
});

test("deletion confirmation is explicit and deletion markers are counted", () => {
  assert.equal(countTemplateDeletionMarkers("CHANNEL|32345678901234567|DELETE\nROLE|2|DELETE"),2);
  assert.equal(isTemplateDeletionConfirmation("CONFIRMAR ELIMINACIONES"),true);
  assert.equal(isTemplateDeletionConfirmation("confirmar eliminación"),true);
  assert.equal(isTemplateDeletionConfirmation("finalizar"),false);
  assert.equal(isTemplateDeletionConfirmation("confirmar"),false);
});
