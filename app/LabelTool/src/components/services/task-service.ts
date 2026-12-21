import Api from "../../hooks/api";
const api = new Api();

export const getTasks = async () => {
    try {
        const tasks = await api.getTasks();
        return tasks;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

export const cancelTask = async (taskId: string) => {
    const task = await api.cancelTask(taskId);
    return task;
};

export const deleteTask = async (taskId: string) => {
    const task = await api.deleteTask(taskId);
    return task;
};
